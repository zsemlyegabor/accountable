from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
)

metadata = MetaData()
version = Table(
    "schema_version", metadata, Column("version", Integer, primary_key=True)
)
organizations = Table(
    "organizations",
    metadata,
    Column("id", String(36), primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(2000)),
    Column("industry", String(2000)),
    Column("notes", Text),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
)
contacts = Table(
    "contacts",
    metadata,
    Column("id", String(36), primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(2000)),
    Column("phone", String(2000)),
    Column("job_title", String(2000)),
    Column(
        "organization_id",
        ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    Column("status", String(20), nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
    CheckConstraint("status IN ('Lead','Qualified','Customer')", name="contact_status"),
)
deals = Table(
    "deals",
    metadata,
    Column("id", String(36), primary_key=True),
    Column("name", String(200), nullable=False),
    Column(
        "organization_id",
        ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    Column(
        "main_contact_id",
        ForeignKey("contacts.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    ),
    Column("stage", String(20), nullable=False),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("expected_close_date", Date, nullable=False),
    Column("actual_close_date", Date),
    Column("position", Integer, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
    CheckConstraint(
        "stage IN ('New','Qualified','Proposal','Negotiation','Won','Lost')",
        name="deal_stage",
    ),
    CheckConstraint("value_cents >= 0", name="deal_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="deal_probability"),
    CheckConstraint("position >= 0", name="deal_position"),
    CheckConstraint(
        "(stage IN ('Won','Lost') AND actual_close_date IS NOT NULL) OR (stage NOT IN ('Won','Lost') AND actual_close_date IS NULL)",
        name="deal_close_date",
    ),
)
Index("ix_deals_stage_position", deals.c.stage, deals.c.position)
activities = Table(
    "activities",
    metadata,
    Column("id", String(36), primary_key=True),
    Column("type", String(10), nullable=False),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime(timezone=True), nullable=False, index=True),
    Column("contact_id", ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column(
        "captured_contact_id",
        ForeignKey("contacts.id", ondelete="RESTRICT"),
        index=True,
    ),
    Column("follow_up_date", Date, index=True),
    Column("follow_up_done", Boolean, nullable=False, default=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
    CheckConstraint("type IN ('Note','Call','Email')", name="activity_type"),
    CheckConstraint(
        "(contact_id IS NOT NULL AND deal_id IS NULL AND captured_contact_id IS NULL) OR (contact_id IS NULL AND deal_id IS NOT NULL AND captured_contact_id IS NOT NULL)",
        name="activity_parent",
    ),
)
stage_events = Table(
    "deal_stage_events",
    metadata,
    Column("id", String(36), primary_key=True),
    Column(
        "deal_id",
        ForeignKey("deals.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    Column("from_stage", String(20), nullable=False),
    Column("to_stage", String(20), nullable=False),
    Column("occurred_at", DateTime(timezone=True), nullable=False, index=True),
)
