import pandas as pd
import json
from app import db
from app.models import DataSheet

class ExcelProcessor:
    """Service for processing Excel files and extracting data information"""
    
    def __init__(self):
        self.max_sample_rows = 5  # Number of sample rows to store
    
    def process_file(self, file_path, file_id):
        """
        Process Excel file and extract sheet information
        
        Args:
            file_path (str): Path to the Excel file
            file_id (int): ID of the uploaded file record
            
        Returns:
            list: List of sheet information dictionaries
        """
        sheets_info = []
        
        try:
            # Read Excel file to get sheet names
            excel_file = pd.ExcelFile(file_path)
            
            for sheet_name in excel_file.sheet_names:
                sheet_info = self._process_sheet(excel_file, sheet_name, file_id)
                sheets_info.append(sheet_info)
            
            return sheets_info
            
        except Exception as e:
            raise Exception(f"Error processing Excel file: {str(e)}")
    
    def _process_sheet(self, excel_file, sheet_name, file_id):
        """
        Process individual sheet and extract metadata
        
        Args:
            excel_file: Pandas ExcelFile object
            sheet_name (str): Name of the sheet to process
            file_id (int): ID of the uploaded file record
            
        Returns:
            dict: Sheet information
        """
        try:
            # Read the sheet
            df = pd.read_excel(excel_file, sheet_name=sheet_name)
            
            # Basic information
            row_count, column_count = df.shape
            
            # Column information with data types and sample values
            columns_info = []
            for col in df.columns:
                col_info = {
                    'name': str(col),
                    'type': str(df[col].dtype),
                    'null_count': int(df[col].isnull().sum()),
                    'unique_count': int(df[col].nunique()),
                    'sample_values': df[col].dropna().head(3).tolist()
                }
                
                # Add basic statistics for numeric columns
                if df[col].dtype in ['int64', 'float64']:
                    col_info.update({
                        'min': float(df[col].min()) if pd.notna(df[col].min()) else None,
                        'max': float(df[col].max()) if pd.notna(df[col].max()) else None,
                        'mean': float(df[col].mean()) if pd.notna(df[col].mean()) else None
                    })
                
                columns_info.append(col_info)
            
            # Sample data (first few rows)
            sample_data = df.head(self.max_sample_rows).fillna('').to_dict('records')
            
            # Create DataSheet record
            data_sheet = DataSheet(
                file_id=file_id,
                sheet_name=sheet_name,
                row_count=row_count,
                column_count=column_count
            )
            
            data_sheet.set_columns_info(columns_info)
            data_sheet.set_sample_data(sample_data)
            
            db.session.add(data_sheet)
            db.session.commit()
            
            return data_sheet.to_dict()
            
        except Exception as e:
            raise Exception(f"Error processing sheet '{sheet_name}': {str(e)}")
    
    def get_sheet_data(self, file_path, sheet_name, limit=None):
        """
        Get full data from a specific sheet
        
        Args:
            file_path (str): Path to the Excel file
            sheet_name (str): Name of the sheet
            limit (int, optional): Maximum number of rows to return
            
        Returns:
            pandas.DataFrame: Sheet data
        """
        try:
            df = pd.read_excel(file_path, sheet_name=sheet_name)
            
            if limit:
                df = df.head(limit)
                
            return df
            
        except Exception as e:
            raise Exception(f"Error reading sheet data: {str(e)}")
    
    def analyze_data_for_query(self, file_path, sheet_name, query_context=None):
        """
        Analyze data structure for AI query processing
        
        Args:
            file_path (str): Path to the Excel file
            sheet_name (str): Name of the sheet
            query_context (str, optional): Context about what user is asking
            
        Returns:
            dict: Analysis results for AI processing
        """
        try:
            df = pd.read_excel(file_path, sheet_name=sheet_name)
            
            analysis = {
                'shape': df.shape,
                'columns': list(df.columns),
                'dtypes': df.dtypes.to_dict(),
                'null_counts': df.isnull().sum().to_dict(),
                'numeric_columns': df.select_dtypes(include=['number']).columns.tolist(),
                'categorical_columns': df.select_dtypes(include=['object']).columns.tolist(),
                'sample_data': df.head(10).to_dict('records')
            }
            
            # Add descriptive statistics for numeric columns
            if analysis['numeric_columns']:
                analysis['numeric_stats'] = df.describe().to_dict()
            
            # Add value counts for categorical columns (top 10 values)
            categorical_stats = {}
            for col in analysis['categorical_columns']:
                if df[col].nunique() <= 20:  # Only for columns with reasonable number of unique values
                    categorical_stats[col] = df[col].value_counts().head(10).to_dict()
            
            analysis['categorical_stats'] = categorical_stats
            
            return analysis
            
        except Exception as e:
            raise Exception(f"Error analyzing data: {str(e)}")