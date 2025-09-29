from flask import Blueprint, request, jsonify
import time
from app import db
from app.models import UploadedFile, DataSheet, Query
from app.services.ai_service import OllamaAIService, convert_to_json_serializable
from app.services.excel_processor import ExcelProcessor

query_bp = Blueprint('query', __name__)

@query_bp.route('/ask', methods=['POST'])
def ask_question():
    """Process natural language question about uploaded data"""
    try:
        data = request.get_json()
        
        if not data or 'question' not in data or 'file_id' not in data:
            return jsonify({'error': 'Question and file_id are required'}), 400
        
        user_question = data['question'].strip()
        file_id = data['file_id']
        sheet_name = data.get('sheet_name')  # Optional specific sheet
        
        if not user_question:
            return jsonify({'error': 'Question cannot be empty'}), 400
        
        # Verify file exists
        uploaded_file = UploadedFile.query.get(file_id)
        if not uploaded_file:
            return jsonify({'error': 'File not found'}), 404
        
        if not uploaded_file.processed:
            return jsonify({'error': 'File is still being processed'}), 400
        
        start_time = time.time()
        
        # Get data context for AI analysis
        data_context = _get_data_context(uploaded_file, sheet_name)
        
        # Initialize AI service
        ai_service = OllamaAIService()
        
        # Test AI connection
        connection_status = ai_service.test_connection()
        if not connection_status['connected']:
            return jsonify({
                'error': 'AI service unavailable',
                'details': connection_status.get('error', 'Unknown error')
            }), 503
        
        # Generate AI analysis
        ai_response = ai_service.generate_data_analysis(user_question, data_context)
        
        if not ai_response.get('success', False):
            return jsonify({'error': ai_response.get('error', 'AI analysis failed')}), 500
        
        # Generate chart configuration if visualization is suggested
        chart_data = None
        table_data = None
        
        if ai_response.get('suggested_visualization') != 'none':
            processor = ExcelProcessor()
            sheet_to_use = sheet_name or uploaded_file.sheets[0].sheet_name
            raw_data = processor.get_sheet_data(uploaded_file.file_path, sheet_to_use, limit=1000)
            
            chart_config = ai_service.generate_chart_config(ai_response, raw_data)
            if chart_config:
                if chart_config['type'] == 'table':
                    table_data = chart_config['data']
                else:
                    chart_data = chart_config
        
        execution_time = time.time() - start_time
        
        # Save query to database
        query_record = Query(
            file_id=file_id,
            user_question=user_question,
            ai_response=ai_response['response'],
            query_type=ai_response.get('analysis_type', 'general'),
            execution_time=execution_time
        )
        
        if chart_data:
            query_record.set_chart_data(chart_data)
        if table_data:
            query_record.set_table_data(table_data)
        
        db.session.add(query_record)
        db.session.commit()
        
        return jsonify({
            'success': True,
            'query_id': query_record.id,
            'response': ai_response['response'],
            'analysis_type': ai_response.get('analysis_type'),
            'suggested_visualization': ai_response.get('suggested_visualization'),
            'chart_data': chart_data,
            'table_data': table_data,
            'execution_time': execution_time,
            'metadata': ai_response.get('metadata', {})
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Error processing question: {str(e)}'}), 500

@query_bp.route('/history/<int:file_id>', methods=['GET'])
def get_query_history(file_id):
    """Get query history for a specific file"""
    try:
        # Verify file exists
        uploaded_file = UploadedFile.query.get(file_id)
        if not uploaded_file:
            return jsonify({'error': 'File not found'}), 404
        
        # Get queries ordered by most recent
        queries = Query.query.filter_by(file_id=file_id)\
                           .order_by(Query.created_date.desc())\
                           .all()
        
        return jsonify({
            'file_id': file_id,
            'file_name': uploaded_file.original_filename,
            'queries': [query.to_dict() for query in queries]
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Error retrieving query history: {str(e)}'}), 500

@query_bp.route('/ai/status', methods=['GET'])
def check_ai_status():
    """Check if AI service is available"""
    try:
        ai_service = OllamaAIService()
        status = ai_service.test_connection()
        
        return jsonify({
            'ai_available': status['connected'],
            'model': ai_service.model,
            'details': status
        }), 200
        
    except Exception as e:
        return jsonify({
            'ai_available': False,
            'error': str(e)
        }), 200

def _get_data_context(uploaded_file, sheet_name=None):
    """
    Get comprehensive data context for AI analysis
    
    Args:
        uploaded_file: UploadedFile model instance
        sheet_name: Optional specific sheet name
        
    Returns:
        dict: Data context for AI
    """
    try:
        # If specific sheet requested, use that; otherwise use first sheet
        if sheet_name:
            sheet = DataSheet.query.filter_by(
                file_id=uploaded_file.id, 
                sheet_name=sheet_name
            ).first()
        else:
            sheet = uploaded_file.sheets[0] if uploaded_file.sheets else None
        
        if not sheet:
            raise Exception("No sheet data found")
        
        # Get detailed analysis from Excel processor
        processor = ExcelProcessor()
        detailed_analysis = processor.analyze_data_for_query(
            uploaded_file.file_path, 
            sheet.sheet_name
        )
        
        # Combine with stored sheet information
        context = {
            'file_name': uploaded_file.original_filename,
            'sheet_name': sheet.sheet_name,
            'basic_info': sheet.to_dict(),
            **detailed_analysis
        }
        
        return context
        
    except Exception as e:
        raise Exception(f"Error getting data context: {str(e)}")

@query_bp.route('/generate-all-charts', methods=['POST'])
def generate_all_charts():
    """Generate all chart types for the uploaded file automatically"""
    try:
        data = request.get_json()
        file_id = data.get('file_id')
        sheet_name = data.get('sheet_name')
        
        if not file_id:
            return jsonify({'error': 'File ID is required'}), 400
        
        # Get uploaded file info
        uploaded_file = db.session.query(UploadedFile).filter_by(id=file_id).first()
        if not uploaded_file:
            return jsonify({'error': 'File not found'}), 404
        
        # Get raw data for chart generation
        processor = ExcelProcessor()
        sheet_to_use = sheet_name or uploaded_file.sheets[0].sheet_name
        raw_data = processor.get_sheet_data(uploaded_file.file_path, sheet_to_use, limit=1000)
        
        if raw_data.empty:
            return jsonify({'error': 'No data found in the sheet'}), 400
        
        # Initialize AI service
        ai_service = OllamaAIService()
        
        # Create a mock analysis response for all charts
        mock_analysis = {
            'success': True,
            'suggested_visualization': 'all_charts',
            'response': 'Generated all available chart types for your data visualization.'
        }
        
        # Generate all charts configuration
        chart_config = ai_service.generate_chart_config(mock_analysis, raw_data)
        
        if not chart_config:
            return jsonify({'error': 'Failed to generate charts'}), 500
        
        return jsonify({
            'success': True,
            'chart_data': chart_config,
            'message': 'All charts generated successfully'
        })
        
    except Exception as e:
        return jsonify({'error': f'Failed to generate all charts: {str(e)}'}), 500

@query_bp.route('/generate-analysis-report', methods=['POST'])
def generate_analysis_report():
    """Generate comprehensive analysis report for uploaded Excel file"""
    try:
        data = request.get_json()
        file_id = data.get('file_id')
        sheet_name = data.get('sheet_name')
        
        if not file_id:
            return jsonify({'error': 'File ID is required'}), 400
        
        # Get uploaded file info
        uploaded_file = db.session.query(UploadedFile).filter_by(id=file_id).first()
        if not uploaded_file:
            return jsonify({'error': 'File not found'}), 404
        
        # Get raw data for analysis
        processor = ExcelProcessor()
        sheet_to_use = sheet_name or uploaded_file.sheets[0].sheet_name
        raw_data = processor.get_sheet_data(uploaded_file.file_path, sheet_to_use, limit=None)
        
        if raw_data.empty:
            return jsonify({'error': 'No data found in the sheet'}), 400
        
        # Generate comprehensive analysis
        analysis_report = _generate_comprehensive_analysis(raw_data, uploaded_file, sheet_to_use)
        
        # Generate sample visualizations
        ai_service = OllamaAIService()
        sample_charts = _generate_sample_visualizations(ai_service, raw_data)
        
        return jsonify({
            'success': True,
            'analysis_report': analysis_report,
            'sample_charts': sample_charts,
            'message': 'Comprehensive analysis report generated successfully'
        })
        
    except Exception as e:
        return jsonify({'error': f'Failed to generate analysis report: {str(e)}'}), 500

def _generate_comprehensive_analysis(df, uploaded_file, sheet_name):
    """Generate detailed analysis of the Excel data"""
    import pandas as pd
    import numpy as np
    
    analysis = {
        'file_info': {
            'filename': uploaded_file.original_filename,
            'sheet_name': sheet_name,
            'file_size': f"{uploaded_file.file_size / 1024:.2f} KB" if uploaded_file.file_size else "Unknown"
        },
        'data_overview': {
            'total_rows': len(df),
            'total_columns': len(df.columns),
            'data_shape': f"{len(df)} rows × {len(df.columns)} columns"
        },
        'columns_analysis': [],
        'data_quality': {},
        'statistical_summary': {},
        'data_types': {},
        'missing_data': {},
        'unique_values': {},
        'recommendations': []
    }
    
    # Analyze each column
    for i, col in enumerate(df.columns):
        col_data = df[col]
        col_analysis = {
            'column_index': i + 1,
            'column_name': str(col) if col and str(col).strip() else f"Unnamed Column {i+1}",
            'original_name': str(col),
            'data_type': str(col_data.dtype),
            'non_null_count': convert_to_json_serializable(col_data.count()),
            'null_count': convert_to_json_serializable(col_data.isnull().sum()),
            'null_percentage': convert_to_json_serializable(round((col_data.isnull().sum() / len(col_data)) * 100, 2)),
            'unique_count': convert_to_json_serializable(col_data.nunique()),
            'uniqueness_percentage': convert_to_json_serializable(round((col_data.nunique() / len(col_data)) * 100, 2))
        }
        
        # Add sample values
        sample_values = col_data.dropna().head(5).tolist()
        col_analysis['sample_values'] = [str(val) for val in sample_values]
        
        # Detect data issues
        issues = []
        if col_analysis['null_percentage'] > 50:
            issues.append("High missing data (>50%)")
        if str(col).strip() == '' or 'Unnamed' in str(col):
            issues.append("Missing or unclear column name")
        if col_data.dtype == 'object':
            # Check for mixed types or dirty data
            sample_non_null = col_data.dropna().head(100)
            if len(sample_non_null) > 0:
                type_variety = len(set(type(val).__name__ for val in sample_non_null))
                if type_variety > 2:
                    issues.append("Mixed data types detected")
        
        col_analysis['data_issues'] = issues
        
        # Statistical analysis for numeric columns
        if pd.api.types.is_numeric_dtype(col_data):
            try:
                col_analysis['statistics'] = {
                    'mean': convert_to_json_serializable(round(col_data.mean(), 2)) if not col_data.empty else None,
                    'median': convert_to_json_serializable(round(col_data.median(), 2)) if not col_data.empty else None,
                    'std': convert_to_json_serializable(round(col_data.std(), 2)) if not col_data.empty else None,
                    'min': convert_to_json_serializable(round(col_data.min(), 2)) if not col_data.empty else None,
                    'max': convert_to_json_serializable(round(col_data.max(), 2)) if not col_data.empty else None,
                    'range': convert_to_json_serializable(round(col_data.max() - col_data.min(), 2)) if not col_data.empty else None
                }
            except:
                col_analysis['statistics'] = None
        
        analysis['columns_analysis'].append(col_analysis)
    
    # Overall data quality assessment
    total_cells = len(df) * len(df.columns)
    missing_cells = df.isnull().sum().sum()
    analysis['data_quality'] = {
        'overall_completeness': convert_to_json_serializable(round(((total_cells - missing_cells) / total_cells) * 100, 2)),
        'clean_rows': convert_to_json_serializable(len(df.dropna())),
        'dirty_rows': convert_to_json_serializable(len(df) - len(df.dropna())),
        'completeness_ratio': f"{convert_to_json_serializable(total_cells - missing_cells)}/{convert_to_json_serializable(total_cells)}"
    }
    
    # Generate recommendations
    recommendations = []
    if analysis['data_quality']['overall_completeness'] < 80:
        recommendations.append("Consider data cleaning - high amount of missing values detected")
    
    unnamed_cols = [col for col in analysis['columns_analysis'] if 'Unnamed' in col['column_name']]
    if unnamed_cols:
        recommendations.append(f"Add proper column names for {len(unnamed_cols)} unnamed columns")
    
    high_missing_cols = [col for col in analysis['columns_analysis'] if col['null_percentage'] > 30]
    if high_missing_cols:
        recommendations.append(f"Review {len(high_missing_cols)} columns with >30% missing data")
    
    numeric_cols = [col for col in analysis['columns_analysis'] if 'statistics' in col and col['statistics']]
    if len(numeric_cols) >= 2:
        recommendations.append("Multiple numeric columns available - consider correlation analysis")
    
    categorical_cols = [col for col in analysis['columns_analysis'] if col['data_type'] == 'object']
    if categorical_cols:
        recommendations.append(f"Found {len(categorical_cols)} categorical columns - suitable for pie/bar charts")
    
    analysis['recommendations'] = recommendations
    
    return analysis

def _generate_sample_visualizations(ai_service, df):
    """Generate 3-4 sample visualizations for the report"""
    sample_charts = []
    
    try:
        # Generate bar chart
        bar_config = ai_service._generate_bar_chart_config(df)
        if bar_config.get('data'):
            bar_config['chart_type'] = 'bar_chart'
            sample_charts.append(bar_config)
        
        # Generate pie chart
        pie_config = ai_service._generate_pie_chart_config(df)
        if pie_config.get('data'):
            pie_config['chart_type'] = 'pie_chart'
            sample_charts.append(pie_config)
        
        # Generate line chart if we have numeric data
        numeric_cols = df.select_dtypes(include=['number']).columns
        if len(numeric_cols) > 0:
            line_config = ai_service._generate_line_chart_config(df)
            if line_config.get('data'):
                line_config['chart_type'] = 'line_chart'
                sample_charts.append(line_config)
        
        # Generate scatter plot if we have 2+ numeric columns
        if len(numeric_cols) >= 2:
            scatter_config = ai_service._generate_scatter_chart_config(df)
            if scatter_config.get('data'):
                scatter_config['chart_type'] = 'scatter_plot'
                sample_charts.append(scatter_config)
    
    except Exception as e:
        print(f"Error generating sample visualizations: {e}")
    
    return sample_charts