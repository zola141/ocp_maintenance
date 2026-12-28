import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.bootstrap import seed_demo_data
from app.core.database import Base
from app.core.security import hash_password, verify_password
from app.models.models import Machine, User

engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture()
def db():
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    yield session
    session.close()
    Base.metadata.drop_all(bind=engine)


def test_bootstrap_creates_demo_admin_and_seed_data(db):
    seed_demo_data(db)

    admin = db.query(User).filter(User.email == "admin@ocp.demo").one()
    assert verify_password("Admin123!", admin.password_hash)
    assert db.query(User).filter(User.email == "tech@ocp.demo").one()
    assert db.query(Machine).count() == 2


def test_bootstrap_resets_demo_admin_password_without_deleting_existing_data(db):
    admin = User(
        full_name="Existing admin",
        email="admin@ocp.demo",
        password_hash=hash_password("OldPassword123!"),
        role="ADMIN",
    )
    other_user = User(
        full_name="Existing user",
        email="existing@ocp.demo",
        password_hash=hash_password("OtherPassword123!"),
        role="TECHNICIAN",
    )
    db.add_all([admin, other_user])
    db.commit()

    seed_demo_data(db)

    db.refresh(admin)
    assert verify_password("Admin123!", admin.password_hash)
    assert db.query(User).count() == 2
    assert db.query(User).filter(User.email == other_user.email).one()
