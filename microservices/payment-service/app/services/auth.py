from typing import Annotated

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import settings
from app.schemas.store import Identity

keys = jwt.PyJWKClient(f"{settings.iam_url.rstrip('/')}/oauth2/jwks", timeout=5)


def current_user(credentials: Annotated[HTTPAuthorizationCredentials, Depends(HTTPBearer(auto_error=False))]):
    unauthorized = HTTPException(401, "Please sign in again", headers={"WWW-Authenticate": "Bearer"})
    if not credentials:
        raise unauthorized
    token = credentials.credentials
    try:
        key = keys.get_signing_key_from_jwt(token)
        # IAM REST login tokens have a UUID sub, username and jti, and no aud.
        claims = jwt.decode(token, key.key, algorithms=["RS256"], issuer=settings.iam_issuer,
                            options={"require": ["exp", "iat", "iss", "sub", "jti", "preferred_username"]})
        return Identity(id=claims["sub"], username=claims["preferred_username"], roles=claims.get("roles", []),
                        name=claims.get("name") or claims["preferred_username"], email=claims.get("email", ""))
    except jwt.exceptions.PyJWKClientConnectionError as exc:
        raise HTTPException(503, "IAM verification unavailable") from exc
    except (jwt.PyJWTError, ValueError, TypeError) as exc:
        raise unauthorized from exc


User = Annotated[Identity, Depends(current_user)]

def require_admin(user: User) -> Identity:
    if "ADMIN" not in user.roles:
        raise HTTPException(403, "Administrator access required")
    return user


Admin = Annotated[Identity, Depends(require_admin)]
