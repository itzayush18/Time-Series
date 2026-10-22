from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class EvaluationCreate(BaseModel):
    submission_uuid: UUID
    recipe_id: str = Field(pattern=r"^[a-f0-9]{64}$")


class EvaluationReport(BaseModel):
    lease_token: str
    status: Literal["succeeded", "failed"]
    result: dict | None = None
    error: str | None = Field(default=None, max_length=2000)


class EvaluationLease(BaseModel):
    lease_token: str


class EvaluationReview(BaseModel):
    decision: Literal["approved", "rejected"]
    notes: str | None = Field(default=None, max_length=2000)
