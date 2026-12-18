from pathlib import Path
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.models.models import Document

router = APIRouter(prefix="/documents", tags=["Documents"])

@router.get("")
def list_documents(db: Session = Depends(get_db)):
    return [{"id": d.id, "machine_id": d.machine_id, "title": d.title, "filename": d.filename,
             "mime_type": d.mime_type} for d in db.query(Document).all()]

@router.post("")
async def upload_document(title: str, machine_id: int | None = None, file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename:
        raise HTTPException(status_code=422, detail="Nom de fichier requis")
    safe_name = Path(file.filename).name
    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    path = upload_dir / f"{len(list(upload_dir.iterdir()))}_{safe_name}"
    path.write_bytes(await file.read())
    doc = Document(machine_id=machine_id, title=title, filename=safe_name, stored_path=str(path), mime_type=file.content_type)
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return {"id": doc.id, "title": doc.title, "filename": doc.filename}

@router.get("/{document_id}/download")
def download(document_id: int, db: Session = Depends(get_db)):
    doc = db.get(Document, document_id)
    if not doc or not Path(doc.stored_path).is_file():
        raise HTTPException(status_code=404, detail="Document introuvable")
    return FileResponse(doc.stored_path, filename=doc.filename)
