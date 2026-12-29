from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from app.config import settings

# Only the optional API container needs a different address for the host.
url = make_url(settings.database_url)
if settings.database_host_override:
    url = url.set(host=settings.database_host_override)
engine = create_async_engine(url, pool_pre_ping=True)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_db():
    async with SessionLocal() as session:
        yield session
