from flask import Blueprint, request, jsonify, current_app
from werkzeug.utils import secure_filename
import os
import pandas as pd
from app import db
from app.models import UploadedFile, DataSheet
from app.services.excel_processor import ExcelProcessor
import time

upload_bp = Blueprint('upload', __name__)

ALLOWED_EXTENSIONS = {'xlsx', 'xls'}

def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@upload_bp.route('/file', methods=['POST'])
def upload_file():
    """Upload and process Excel file"""
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if not allowed_file(file.filename):
            return jsonify({'error': 'Invalid file type. Please upload Excel files (.xlsx, .xls)'}), 400
        
        # Generate secure filename
        original_filename = file.filename
        filename = secure_filename(original_filename)
        timestamp = str(int(time.time()))
        filename = f"{timestamp}_{filename}"
        
        # Ensure upload directory exists
        upload_folder = current_app.config['UPLOAD_FOLDER']
        os.makedirs(upload_folder, exist_ok=True)
        
        # Save file
        file_path = os.path.join(upload_folder, filename)
        file.save(file_path)
        file_size = os.path.getsize(file_path)
        
        # Create database record
        uploaded_file = UploadedFile(
            filename=filename,
            original_filename=original_filename,
            file_path=file_path,
            file_size=file_size
        )
        
        db.session.add(uploaded_file)
        db.session.commit()
        
        # Process the Excel file
        processor = ExcelProcessor()
        sheets_info = processor.process_file(file_path, uploaded_file.id)
        
        # Update processed status
        uploaded_file.processed = True
        db.session.commit()
        
        return jsonify({
            'message': 'File uploaded and processed successfully',
            'file_id': uploaded_file.id,
            'file_info': uploaded_file.to_dict(),
            'sheets': sheets_info
        }), 200
        
    except Exception as e:
        # Clean up file if error occurs
        if 'file_path' in locals() and os.path.exists(file_path):
            os.remove(file_path)
        
        return jsonify({'error': f'Error processing file: {str(e)}'}), 500

@upload_bp.route('/files', methods=['GET'])
def get_uploaded_files():
    """Get list of all uploaded files"""
    try:
        files = UploadedFile.query.order_by(UploadedFile.upload_date.desc()).all()
        return jsonify({
            'files': [file.to_dict() for file in files]
        }), 200
    except Exception as e:
        return jsonify({'error': f'Error retrieving files: {str(e)}'}), 500

@upload_bp.route('/file/<int:file_id>', methods=['DELETE'])
def delete_file(file_id):
    """Delete uploaded file and associated data"""
    try:
        uploaded_file = UploadedFile.query.get_or_404(file_id)
        
        # Delete physical file
        if os.path.exists(uploaded_file.file_path):
            os.remove(uploaded_file.file_path)
        
        # Delete database records (cascades to sheets and queries)
        db.session.delete(uploaded_file)
        db.session.commit()
        
        return jsonify({'message': 'File deleted successfully'}), 200
        
    except Exception as e:
        return jsonify({'error': f'Error deleting file: {str(e)}'}), 500