import logging
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.services.analytics_service import (
    get_overview_stats,
    get_daily_usage,
    get_form_type_distribution,
)

router = APIRouter(prefix="/analytics", tags=["analytics"])
logger = logging.getLogger(__name__)


@router.get("")
def get_analytics(db: Session = Depends(get_db)):
    """Get full analytics data for the dashboard."""
    stats = get_overview_stats(db)
    daily = get_daily_usage(db, days=30)
    distribution = get_form_type_distribution(db)

    return {
        "overview": stats,
        "daily_usage": daily,
        "form_type_distribution": distribution,
    }


@router.get("/overview")
def get_overview(db: Session = Depends(get_db)):
    """Get overview stats only."""
    return get_overview_stats(db)


@router.get("/daily")
def get_daily(days: int = 30, db: Session = Depends(get_db)):
    """Get daily usage stats."""
    return get_daily_usage(db, days=min(days, 90))
