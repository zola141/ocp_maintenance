from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.models import Machine, User


def seed_demo_data(db: Session) -> None:
    has_users = db.query(User).first() is not None
    admin = db.query(User).filter(User.email == "admin@ocp.demo").first()

    if admin is None:
        db.add(User(
            full_name="Administrateur DEMO",
            email="admin@ocp.demo",
            password_hash=hash_password("Admin123!"),
            role="ADMIN",
            department="Maintenance",
        ))
    else:
        admin.password_hash = hash_password("Admin123!")

    if not has_users:
        db.add(User(
            full_name="Technicien DEMO",
            email="tech@ocp.demo",
            password_hash=hash_password("Tech1234!"),
            role="TECHNICIAN",
            department="Maintenance",
        ))
        db.add_all([
            Machine(
                code="DEMO-D11T",
                name="Caterpillar D11T",
                machine_type="Bulldozer",
                manufacturer="Caterpillar",
                model="D11T",
                status="Operational",
                department="Mine",
            ),
            Machine(
                code="DEMO-994F",
                name="Caterpillar 994F",
                machine_type="Chargeuse",
                manufacturer="Caterpillar",
                model="994F",
                status="Under maintenance",
                department="Mine",
            ),
        ])

    db.commit()
