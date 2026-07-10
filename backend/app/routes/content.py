"""
Public content API — serves guide page HTML and site settings to the frontend.
No authentication required.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from app.models.models import PageContent, SiteSetting

content_router = APIRouter(prefix="/content", tags=["Content"])


class PageContentRead(BaseModel):
    slug: str
    title: str
    content: str
    breadcrumb_label: Optional[str] = None
    sort_order: int = 0

    class Config:
        from_attributes = True


class SiteSettingRead(BaseModel):
    key: str
    value: str

    class Config:
        from_attributes = True


@content_router.get("/pages", response_model=List[PageContentRead])
async def list_pages():
    """List all published pages (slug + title only, for navigation)."""
    pages = await PageContent.filter(is_published=True).order_by("sort_order", "slug").all()
    return pages


@content_router.get("/pages/{slug:path}", response_model=PageContentRead)
async def get_page(slug: str):
    """Fetch a single page's HTML content by its slug."""
    page = await PageContent.get_or_none(slug=slug, is_published=True)
    if not page:
        raise HTTPException(status_code=404, detail=f"Page '{slug}' not found")
    return page


@content_router.get("/settings", response_model=List[SiteSettingRead])
async def get_all_settings():
    """Return all site-wide settings as a key-value list."""
    settings = await SiteSetting.all()
    return settings


@content_router.get("/settings/{key}", response_model=SiteSettingRead)
async def get_setting(key: str):
    """Return a single site setting by key."""
    setting = await SiteSetting.get_or_none(key=key)
    if not setting:
        raise HTTPException(status_code=404, detail=f"Setting '{key}' not found")
    return setting


class ResearchPaperRead(BaseModel):
    id: int
    title: str
    url: str
    code: Optional[str] = None
    venue: Optional[str] = None
    category: str
    starred: bool

    class Config:
        from_attributes = True


@content_router.get("/papers", response_model=List[ResearchPaperRead])
async def list_papers():
    """List all research papers in the database."""
    from app.models.models import ResearchPaper
    papers = await ResearchPaper.all().order_by("-starred", "-created_at")
    return papers
