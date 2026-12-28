import hmac
from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.models.models import User
from app.schemas.schemas import LoginRequest, PasswordResetRequest, TokenResponse, UserCreate, UserOut

router = APIRouter(prefix="/auth", tags=["Authentification"])

@router.post("/reset-password")
def reset_password(
    data: PasswordResetRequest,
    db: Session = Depends(get_db),
    reset_token: str | None = Header(default=None, alias="X-Password-Reset-Token"),
):
    configured_token = settings.password_reset_token
    if (
        configured_token is None
        or reset_token is None
        or not hmac.compare_digest(reset_token, configured_token.get_secret_value())
    ):
        raise HTTPException(status_code=403, detail="Réinitialisation non autorisée")

    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    user.password_hash = hash_password(data.password)
    db.commit()
    return {"message": "Mot de passe réinitialisé"}

@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    return TokenResponse(access_token=create_access_token(str(user.id), user.role), role=user.role, full_name=user.full_name)

@router.post("/users", response_model=UserOut)
def create_user(data: UserCreate, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == data.email).first():
        raise HTTPException(status_code=409, detail="Cet utilisateur existe déjà")
    user = User(full_name=data.full_name, email=data.email, password_hash=hash_password(data.password),
                role=data.role, department=data.department)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

@router.get("/users", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db)):
    return db.query(User).order_by(User.full_name).all()
