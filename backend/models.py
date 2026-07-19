import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime
from .database import Base

class PotholeDetection(Base):
    __tablename__ = "detections"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String, index=True)
    pothole_count = Column(Integer, default=0)
    avg_confidence = Column(Float, default=0.0)
    overall_severity = Column(String, default="Small")
    repair_priority = Column(String, default="Low")
    repair_method = Column(String)
    image_path = Column(String)
    boxes_json = Column(String)  # JSON-serialized string of bounding boxes
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
