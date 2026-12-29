import json
import unittest
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

import httpx
from fastapi import HTTPException
from PIL import Image

from app.clients import platform
from app.config import settings
from app.main import app
from app.schemas.store import Identity
from app.services.auth import current_user


class CatalogTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.user = Identity(id=uuid4(), username="manager", name="Manager", email="", roles=["ADMIN"])
        self.enterContext(patch.dict(app.dependency_overrides, {current_user: lambda: self.user}))
        self.directory = Path(self.enterContext(TemporaryDirectory()))
        self.enterContext(patch.object(settings, "product_image_dir", str(self.directory)))
        self.request = self.enterContext(patch.object(platform, "request"))
        self.client = await self.enterAsyncContext(httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"))
        self.url = "/api/admin/products"
        self.fields = dict(name="Tote", price="12.50", quantity=5, available=True, categoryId=3)
        image = BytesIO()
        Image.new("RGB", (24, 18), "green").save(image, "PNG")
        self.photo = {"photo": ("bag.png", image.getvalue(), "image/png")}

    async def test_customer_cannot_manage_catalog(self):
        self.user.roles = ["USER"]
        for url in [self.url, "/api/admin/categories"]:
            self.assertEqual((await self.client.get(url)).status_code, 403)
        response = await self.client.post(self.url, data={"data": json.dumps(self.fields)}, files=self.photo)
        self.assertEqual(response.status_code, 403)
        self.request.assert_not_called()
        self.assertFalse(list(self.directory.iterdir()))

    async def test_create_photo_and_remove(self):
        product_id = str(uuid4())

        async def save(base, path, model, *, owner, body, method):
            self.assertEqual(owner, self.user.id)
            self.assertEqual(path, "/internal/admin/products" + ("/" + product_id if method == "PUT" else ""))
            return dict(**self.fields, id=product_id, sku="ecom-1", revision="124",
                        imageUrl=body["image"], detail=body["detail"])

        self.request.side_effect = save
        response = await self.client.post(self.url, data={"data": json.dumps(self.fields)}, files=self.photo)
        self.assertEqual(response.status_code, 201, response.text)
        self.assertEqual(self.request.call_args.kwargs["method"], "POST")
        photo = await self.client.get(response.json()["imageUrl"])
        self.assertEqual(photo.headers["content-type"], "image/webp")
        self.assertEqual(Image.open(BytesIO(photo.content)).format, "WEBP")

        changes = dict(self.fields, revision="124", removeImage=True)
        updated = await self.client.put(f"{self.url}/{product_id}", data={"data": json.dumps(changes)})
        self.assertEqual(updated.status_code, 200, updated.text)
        self.assertEqual(self.request.call_args.kwargs["method"], "PUT")
        self.assertTrue(self.request.call_args.kwargs["body"]["removeImage"])
        self.assertIsNone(updated.json()["imageUrl"])

    async def test_reject_invalid_input_before_saving(self):
        for invalid in [dict(name=" "), dict(price="0.001"), dict(quantity=-1), dict(image="/fake.webp")]:
            response = await self.client.post(self.url, data={"data": json.dumps(self.fields | invalid)})
            self.assertEqual(response.status_code, 422)
        data = {"data": json.dumps(self.fields)}
        response = await self.client.put(f"{self.url}/{uuid4()}", data=data)
        self.assertEqual(response.status_code, 422)
        response = await self.client.post(self.url, data=data, files={"photo": ("bad.png", b"bad", "image/png")})
        self.assertEqual(response.status_code, 422)
        self.request.assert_not_called()

    async def test_stale_edit_discards_only_the_rejected_upload(self):
        self.request.side_effect = HTTPException(409, "Product changed")
        data = {"data": json.dumps(dict(self.fields, revision="99"))}
        response = await self.client.put(f"{self.url}/{uuid4()}", data=data, files=self.photo)
        self.assertEqual(response.status_code, 409, response.text)
        self.assertFalse(list(self.directory.iterdir()))
