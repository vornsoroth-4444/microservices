from pathlib import Path
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import Json

from app.clients import platform
from app.config import settings
from app.schemas.catalog import AdminProduct, Category, ProductChanges
from app.services.auth import Admin
from app.services.product_images import store_photo

router = APIRouter(prefix="/api", tags=["catalog"])
PRODUCTS = "/internal/admin/products"
FormData = Annotated[Json[ProductChanges], Form(
    description='Product JSON. For edits include the current revision.',
    examples=['{"name":"Canvas tote","detail":"Cotton, 18 L","price":"12.50","quantity":5,"available":true}'],
)]
Photo = Annotated[UploadFile | None, File()]


@router.get("/admin/categories")
async def categories(user: Admin) -> list[Category]:
    return await platform.request(settings.product_url, "/internal/admin/categories", list[Category], owner=user.id)


@router.get("/admin/products")
async def products(user: Admin) -> list[AdminProduct]:
    return await platform.request(settings.product_url, PRODUCTS, list[AdminProduct], owner=user.id)


async def save(user, data: ProductChanges, photo: UploadFile | None, product_id: UUID | None = None):
    if product_id and not data.revision:
        raise HTTPException(422, "Reload the product before saving")
    if photo and data.removeImage:
        raise HTTPException(422, "Choose either replacement or removal of the photo")
    path = await store_photo(photo) if photo else None
    body = data.model_dump(mode="json")
    body["image"] = f"/api/product-images/{path.name}" if path else None
    endpoint = f"{PRODUCTS}/{product_id}" if product_id else PRODUCTS
    try:
        return await platform.request(settings.product_url, endpoint, AdminProduct, owner=user.id,
                                      body=body, method="PUT" if product_id else "POST")
    except HTTPException as exc:
        # Only discard a new photo after a definitive rejection. A timeout can follow a committed write.
        if path and exc.status_code < 500:
            path.unlink(missing_ok=True)
        raise


@router.post("/admin/products", status_code=201)
async def create(user: Admin, data: FormData, photo: Photo = None) -> AdminProduct:
    return await save(user, data, photo)


@router.put("/admin/products/{product_id}")
async def update(product_id: UUID, user: Admin, data: FormData, photo: Photo = None) -> AdminProduct:
    return await save(user, data, photo, product_id)


@router.get("/product-images/{image_id}.webp", response_class=FileResponse)
async def image(image_id: UUID):
    path = Path(settings.product_image_dir) / f"{image_id.hex}.webp"
    if not path.is_file():
        raise HTTPException(404, "Photo not found")
    return FileResponse(path, media_type="image/webp", headers={
        "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff",
    })
