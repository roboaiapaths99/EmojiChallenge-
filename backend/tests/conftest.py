import pytest
import pytest_asyncio
from pathlib import Path
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.core.config import settings
import app.core.database as db_module
from app.core.database import FileDatabase, close_database
from app.services.storage_service import storage_service


@pytest_asyncio.fixture(scope="function", autouse=True)
async def init_test_db(tmp_path: Path):
    test_db_file = tmp_path / "test_db.json"
    test_uploads_dir = tmp_path / "uploads"
    test_uploads_dir.mkdir(parents=True, exist_ok=True)

    orig_uploads_dir = storage_service.local_dir
    storage_service.local_dir = test_uploads_dir
    db_module._database_instance = FileDatabase(test_db_file)
    yield
    storage_service.local_dir = orig_uploads_dir
    await close_database()


@pytest_asyncio.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac
