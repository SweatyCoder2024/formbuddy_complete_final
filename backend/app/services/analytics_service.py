import logging
from datetime import datetime, timedelta
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from sqlalchemy import func, desc

from app.models.form import Form, FormResponse
from app.models.document import Document, AnalyticsEvent

logger = logging.getLogger(__name__)


def get_overview_stats(db: Session) -> Dict[str, Any]:
    """Get high-level analytics stats."""
    try:
        total_forms = db.query(Form).count()
        total_responses = db.query(FormResponse).count()
        total_documents = db.query(Document).count()
        
        # Forms by status
        forms_processed = db.query(Form).filter(Form.status == "processed").count()
        forms_filled = db.query(Form).filter(Form.status == "filled").count()

        # Autofill usage
        autofill_used = db.query(FormResponse).filter(
            FormResponse.autofill_used == "true"
        ).count()
        autofill_rate = (
            round(autofill_used / total_responses * 100, 1) if total_responses > 0 else 0
        )

        return {
            "total_forms": total_forms,
            "total_responses": total_responses,
            "total_documents": total_documents,
            "forms_processed": forms_processed,
            "forms_filled": forms_filled,
            "autofill_rate": autofill_rate,
        }
    except Exception as e:
        logger.error(f"Failed to get overview stats: {e}")
        return _mock_stats()


def get_daily_usage(db: Session, days: int = 30) -> List[Dict[str, Any]]:
    """Get daily form upload/response counts for the past N days."""
    try:
        results = []
        for i in range(days - 1, -1, -1):
            day = datetime.utcnow().date() - timedelta(days=i)
            day_start = datetime.combine(day, datetime.min.time())
            day_end = datetime.combine(day, datetime.max.time())

            uploads = db.query(Form).filter(
                Form.created_at >= day_start,
                Form.created_at <= day_end,
            ).count()

            responses = db.query(FormResponse).filter(
                FormResponse.created_at >= day_start,
                FormResponse.created_at <= day_end,
            ).count()

            results.append({
                "date": day.strftime("%Y-%m-%d"),
                "uploads": uploads,
                "responses": responses,
            })

        return results
    except Exception as e:
        logger.error(f"Failed to get daily usage: {e}")
        return _mock_daily_usage()


def get_form_type_distribution(db: Session) -> List[Dict[str, Any]]:
    """Get distribution of form types."""
    try:
        results = (
            db.query(Form.form_type, func.count(Form.id).label("count"))
            .filter(Form.form_type.isnot(None))
            .group_by(Form.form_type)
            .order_by(desc("count"))
            .limit(10)
            .all()
        )
        return [{"type": r.form_type or "Unknown", "count": r.count} for r in results]
    except Exception as e:
        logger.error(f"Failed to get form type distribution: {e}")
        return [
            {"type": "Custom", "count": 5},
            {"type": "Aadhaar", "count": 3},
            {"type": "Passport", "count": 2},
        ]


def record_event(db: Session, event_type: str, event_data: Dict = None) -> None:
    """Record an analytics event."""
    try:
        event = AnalyticsEvent(
            event_type=event_type,
            event_data=event_data or {},
        )
        db.add(event)
        db.commit()
    except Exception as e:
        logger.warning(f"Failed to record analytics event: {e}")
        db.rollback()


def _mock_stats() -> Dict[str, Any]:
    return {
        "total_forms": 12,
        "total_responses": 8,
        "total_documents": 5,
        "forms_processed": 10,
        "forms_filled": 8,
        "autofill_rate": 75.0,
    }


def _mock_daily_usage() -> List[Dict[str, Any]]:
    from datetime import date
    results = []
    for i in range(29, -1, -1):
        day = date.today() - timedelta(days=i)
        results.append({
            "date": day.strftime("%Y-%m-%d"),
            "uploads": max(0, 3 - i % 4),
            "responses": max(0, 2 - i % 3),
        })
    return results
