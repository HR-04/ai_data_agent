from app import db
from datetime import datetime
import json

class UploadedFile(db.Model):
    """Model for tracking uploaded Excel files"""
    __tablename__ = 'uploaded_files'
    
    id = db.Column(db.Integer, primary_key=True)
    filename = db.Column(db.String(255), nullable=False)
    original_filename = db.Column(db.String(255), nullable=False)
    file_path = db.Column(db.String(500), nullable=False)
    file_size = db.Column(db.Integer, nullable=False)
    upload_date = db.Column(db.DateTime, default=datetime.utcnow)
    processed = db.Column(db.Boolean, default=False)
    
    # Relationships
    sheets = db.relationship('DataSheet', backref='file', lazy=True, cascade='all, delete-orphan')
    queries = db.relationship('Query', backref='file', lazy=True, cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'filename': self.filename,
            'original_filename': self.original_filename,
            'file_size': self.file_size,
            'upload_date': self.upload_date.isoformat(),
            'processed': self.processed,
            'sheets_count': len(self.sheets)
        }

class DataSheet(db.Model):
    """Model for individual sheets within Excel files"""
    __tablename__ = 'data_sheets'
    
    id = db.Column(db.Integer, primary_key=True)
    file_id = db.Column(db.Integer, db.ForeignKey('uploaded_files.id'), nullable=False)
    sheet_name = db.Column(db.String(255), nullable=False)
    row_count = db.Column(db.Integer, default=0)
    column_count = db.Column(db.Integer, default=0)
    columns_info = db.Column(db.Text)  # JSON string of column information
    sample_data = db.Column(db.Text)   # JSON string of sample rows
    created_date = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'file_id': self.file_id,
            'sheet_name': self.sheet_name,
            'row_count': self.row_count,
            'column_count': self.column_count,
            'columns_info': json.loads(self.columns_info) if self.columns_info else [],
            'sample_data': json.loads(self.sample_data) if self.sample_data else [],
            'created_date': self.created_date.isoformat()
        }
    
    def set_columns_info(self, columns_info):
        self.columns_info = json.dumps(columns_info)
    
    def set_sample_data(self, sample_data):
        self.sample_data = json.dumps(sample_data)

class Query(db.Model):
    """Model for storing user queries and AI responses"""
    __tablename__ = 'queries'
    
    id = db.Column(db.Integer, primary_key=True)
    file_id = db.Column(db.Integer, db.ForeignKey('uploaded_files.id'), nullable=False)
    user_question = db.Column(db.Text, nullable=False)
    ai_response = db.Column(db.Text)
    query_type = db.Column(db.String(100))  # 'analysis', 'visualization', 'summary', etc.
    execution_time = db.Column(db.Float)  # Time taken to process query
    created_date = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Optional: Store visualization data
    chart_data = db.Column(db.Text)  # JSON string for chart configuration
    table_data = db.Column(db.Text)  # JSON string for table data
    
    def to_dict(self):
        return {
            'id': self.id,
            'file_id': self.file_id,
            'user_question': self.user_question,
            'ai_response': self.ai_response,
            'query_type': self.query_type,
            'execution_time': self.execution_time,
            'created_date': self.created_date.isoformat(),
            'chart_data': json.loads(self.chart_data) if self.chart_data else None,
            'table_data': json.loads(self.table_data) if self.table_data else None
        }
    
    def set_chart_data(self, chart_data):
        self.chart_data = json.dumps(chart_data)
    
    def set_table_data(self, table_data):
        self.table_data = json.dumps(table_data)