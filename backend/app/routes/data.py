from flask import Blueprint, jsonify, request
from app.models import UploadedFile, DataSheet
from app.services.excel_processor import ExcelProcessor

data_bp = Blueprint('data', __name__)

@data_bp.route('/file/<int:file_id>', methods=['GET'])
def get_file_info(file_id):
    """Get detailed information about an uploaded file"""
    try:
        uploaded_file = UploadedFile.query.get(file_id)
        if not uploaded_file:
            return jsonify({'error': 'File not found'}), 404
        
        # Get all sheets for this file
        sheets = DataSheet.query.filter_by(file_id=file_id).all()
        
        file_info = uploaded_file.to_dict()
        file_info['sheets'] = [sheet.to_dict() for sheet in sheets]
        
        return jsonify({
            'success': True,
            'file': file_info
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Error retrieving file information: {str(e)}'}), 500

@data_bp.route('/sheet/<int:sheet_id>', methods=['GET'])
def get_sheet_info(sheet_id):
    """Get detailed information about a specific sheet"""
    try:
        sheet = DataSheet.query.get(sheet_id)
        if not sheet:
            return jsonify({'error': 'Sheet not found'}), 404
        
        return jsonify({
            'success': True,
            'sheet': sheet.to_dict()
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Error retrieving sheet information: {str(e)}'}), 500

@data_bp.route('/sheet/<int:sheet_id>/data', methods=['GET'])
def get_sheet_data(sheet_id):
    """Get actual data from a sheet with optional pagination"""
    try:
        sheet = DataSheet.query.get(sheet_id)
        if not sheet:
            return jsonify({'error': 'Sheet not found'}), 404
        
        # Get pagination parameters
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 100, type=int)
        
        # Limit per_page to prevent memory issues
        per_page = min(per_page, 1000)
        
        # Calculate skip and limit
        skip = (page - 1) * per_page
        
        # Get file path
        uploaded_file = UploadedFile.query.get(sheet.file_id)
        if not uploaded_file:
            return jsonify({'error': 'Associated file not found'}), 404
        
        # Use Excel processor to get data
        processor = ExcelProcessor()
        df = processor.get_sheet_data(uploaded_file.file_path, sheet.sheet_name)
        
        # Apply pagination
        total_rows = len(df)
        paginated_df = df.iloc[skip:skip + per_page]
        
        # Convert to records
        data_records = paginated_df.fillna('').to_dict('records')
        
        return jsonify({
            'success': True,
            'data': data_records,
            'pagination': {
                'page': page,
                'per_page': per_page,
                'total_rows': total_rows,
                'total_pages': (total_rows + per_page - 1) // per_page,
                'has_next': skip + per_page < total_rows,
                'has_prev': page > 1
            },
            'columns': list(df.columns)
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Error retrieving sheet data: {str(e)}'}), 500

@data_bp.route('/file/<int:file_id>/sheets', methods=['GET'])
def get_file_sheets(file_id):
    """Get all sheets for a specific file"""
    try:
        uploaded_file = UploadedFile.query.get(file_id)
        if not uploaded_file:
            return jsonify({'error': 'File not found'}), 404
        
        sheets = DataSheet.query.filter_by(file_id=file_id).all()
        
        return jsonify({
            'success': True,
            'file_id': file_id,
            'file_name': uploaded_file.original_filename,
            'sheets': [sheet.to_dict() for sheet in sheets]
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Error retrieving sheets: {str(e)}'}), 500

@data_bp.route('/search', methods=['POST'])
def search_data():
    """Search across uploaded data"""
    try:
        data = request.get_json()
        if not data or 'query' not in data:
            return jsonify({'error': 'Search query is required'}), 400
        
        search_query = data['query'].lower()
        file_id = data.get('file_id')  # Optional: search within specific file
        
        results = []
        
        # Build base query
        query = DataSheet.query
        if file_id:
            query = query.filter_by(file_id=file_id)
        
        sheets = query.all()
        
        for sheet in sheets:
            # Search in sheet name
            if search_query in sheet.sheet_name.lower():
                results.append({
                    'type': 'sheet',
                    'sheet_id': sheet.id,
                    'sheet_name': sheet.sheet_name,
                    'file_id': sheet.file_id,
                    'match_type': 'sheet_name'
                })
            
            # Search in column names
            columns_info = sheet.to_dict().get('columns_info', [])
            for col_info in columns_info:
                if search_query in col_info.get('name', '').lower():
                    results.append({
                        'type': 'column',
                        'sheet_id': sheet.id,
                        'sheet_name': sheet.sheet_name,
                        'file_id': sheet.file_id,
                        'column_name': col_info['name'],
                        'match_type': 'column_name'
                    })
        
        return jsonify({
            'success': True,
            'query': search_query,
            'results': results[:50]  # Limit results
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Error searching data: {str(e)}'}), 500

@data_bp.route('/statistics', methods=['GET'])
def get_statistics():
    """Get overall platform statistics"""
    try:
        total_files = UploadedFile.query.count()
        total_sheets = DataSheet.query.count()
        processed_files = UploadedFile.query.filter_by(processed=True).count()
        
        # Get file size statistics
        files = UploadedFile.query.all()
        total_size = sum(f.file_size for f in files)
        
        return jsonify({
            'success': True,
            'statistics': {
                'total_files': total_files,
                'total_sheets': total_sheets,
                'processed_files': processed_files,
                'total_size_bytes': total_size,
                'average_file_size': total_size / total_files if total_files > 0 else 0
            }
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Error retrieving statistics: {str(e)}'}), 500