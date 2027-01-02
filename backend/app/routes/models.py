from datetime import date
from typing import Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field, field_validator

Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
Status = Literal["Lead", "Qualified", "Customer"]


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    @field_validator("*", mode="after")
    @classmethod
    def no_blank(cls, value, info):
        if isinstance(value, str) and not value:
            raise ValueError("Must not be blank")
        return value


class Organization(Record):
    name: str = Field(min_length=1, max_length=200)
    website: str | None = Field(default=None, max_length=2000)
    industry: str | None = Field(default=None, max_length=2000)
    notes: str | None = Field(default=None, max_length=10000)

    @field_validator("website")
    @classmethod
    def website_valid(cls, value):
        if value is not None:
            parsed = urlparse(value)
            if parsed.scheme not in ("http", "https") or not parsed.netloc:
                raise ValueError("Must be an HTTP or HTTPS URL")
        return value


class OrganizationPatch(Organization):
    name: str | None = Field(default=None, min_length=1, max_length=200)


class Contact(Record):
    name: str = Field(min_length=1, max_length=200)
    email: str | None = Field(default=None, max_length=2000)
    phone: str | None = Field(default=None, max_length=2000)
    job_title: str | None = Field(default=None, max_length=2000)
    organization_id: str | None = Field(default=None, min_length=1, max_length=2000)
    status: Status = "Lead"

    @field_validator("email")
    @classmethod
    def valid_email(cls, value):
        import re

        if value is not None and not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", value):
            raise ValueError("Must be a valid email address")
        return value


class ContactPatch(Contact):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    status: Status | None = None


class Deal(Record):
    name: str = Field(min_length=1, max_length=200)
    organization_id: str = Field(min_length=1, max_length=2000)
    main_contact_id: str = Field(min_length=1, max_length=2000)
    stage: Stage = "New"
    value_cents: int = Field(default=0, ge=0, le=90071992547409, strict=True)
    probability: int | None = Field(default=None, ge=0, le=100, strict=True)
    expected_close_date: date
    actual_close_date: date | None = None
    timezone: str = "UTC"


class DealPatch(Record):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    organization_id: str | None = Field(default=None, min_length=1, max_length=2000)
    main_contact_id: str | None = Field(default=None, min_length=1, max_length=2000)
    stage: Stage | None = None
    value_cents: int | None = Field(default=None, ge=0, le=90071992547409, strict=True)
    probability: int | None = Field(default=None, ge=0, le=100, strict=True)
    expected_close_date: date | None = None
    actual_close_date: date | None = None
    timezone: str = "UTC"
