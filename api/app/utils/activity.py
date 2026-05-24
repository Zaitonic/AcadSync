"""Helpers for notifications and audit logging."""

import json
from typing import Any, Optional

from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog
from app.models.notification import Notification
from app.realtime import queue_event


def create_notification(
    db: Session,
    user_id: str,
    title: str,
    body: str,
    category: str,
    link: Optional[str] = None,
):
    notification = Notification(
        user_id=user_id,
        title=title,
        body=body,
        category=category,
        link=link,
    )
    db.add(notification)
    db.flush()
    payload = {
        "id": notification.id,
        "title": notification.title,
        "body": notification.body,
        "category": notification.category,
        "link": notification.link,
        "is_read": notification.is_read,
        "created_at": notification.created_at.isoformat() if notification.created_at else None,
    }
    queue_event([user_id], "notification_created", payload)
    return notification


def write_audit_log(
    db: Session,
    actor_id: Optional[str],
    action: str,
    entity_type: str,
    entity_id: Optional[Any] = None,
    reason: Optional[str] = None,
    metadata: Optional[dict[str, Any]] = None,
):
    log = AuditLog(
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        reason=reason,
        metadata_json=json.dumps(metadata or {}),
    )
    db.add(log)
    return log
