"""
Structured logging and audit trail service.
"""

import logging
from typing import Optional
from sqlalchemy.orm import Session

from app.database import AuditLogDB, UserDB

logger = logging.getLogger("medipredict.audit")


def record_audit(
    db: Session,
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    user: Optional[UserDB] = None,
    status_code: int = 200,
    details: str = "",
) -> None:
    try:
        entry = AuditLogDB(
            user_id=user.id if user else None,
            actor_email=user.email if user else "anonymous",
            action=action,
            resource_type=resource_type,
            resource_id=str(resource_id) if resource_id is not None else None,
            status_code=status_code,
            details=details[:500] if details else "",
        )
        db.add(entry)
        db.commit()
        logger.info(
            "audit action=%s resource=%s:%s actor=%s status=%s",
            action,
            resource_type,
            resource_id,
            entry.actor_email,
            status_code,
        )
    except Exception as exc:
        db.rollback()
        logger.warning("Failed to persist audit log (%s): %s", action, exc)
