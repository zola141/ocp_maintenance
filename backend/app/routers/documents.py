from pathlib import Path
from uuid import uuid4
from urllib.parse import quote
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, Response
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.models.models import Document
from vercel import blob

router = APIRouter(prefix="/documents", tags=["Documents"])
BLOB_PATH_PREFIX = "vercel-blob://"

@router.get("")
def list_documents(db: Session = Depends(get_db)):
    return [{"id": d.id, "machine_id": d.machine_id, "title": d.title, "filename": d.filename,
             "mime_type": d.mime_type} for d in db.query(Document).all()]

@router.post("")
async def upload_document(title: str, machine_id: int | None = None, file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename:
        raise HTTPException(status_code=422, detail="Nom de fichier requis")
    safe_name = Path(file.filename).name
    contents = await file.read()
    if settings.blob_read_write_token:
        pathname = f"documents/{uuid4().hex}/{safe_name}"
        uploaded = await blob.put_blob(
            pathname,
            contents,
            access="private",
            content_type=file.content_type,
        )
        stored_path = BLOB_PATH_PREFIX + uploaded.pathname
    else:
        upload_dir = Path(settings.upload_dir)
        upload_dir.mkdir(parents=True, exist_ok=True)
        path = upload_dir / f"{uuid4().hex}_{safe_name}"
        path.write_bytes(contents)
        stored_path = str(path)
    doc = Document(machine_id=machine_id, title=title, filename=safe_name, stored_path=stored_path, mime_type=file.content_type)
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return {"id": doc.id, "title": doc.title, "filename": doc.filename}

@router.get("/{document_id}/download")
async def download(document_id: int, db: Session = Depends(get_db)):
    doc = db.get(Document, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document introuvable")
    if doc.stored_path.startswith(BLOB_PATH_PREFIX):
        result = await blob.get_blob(
            doc.stored_path.removeprefix(BLOB_PATH_PREFIX),
            access="private",
        )
        return Response(
            content=result.body,
            media_type=doc.mime_type or "application/octet-stream",
            headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(doc.filename, safe='')}"},
        )
    if not Path(doc.stored_path).is_file():
        raise HTTPException(status_code=404, detail="Document introuvable")
    return FileResponse(doc.stored_path, filename=doc.filename)
