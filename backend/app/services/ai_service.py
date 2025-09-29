import requests
import json
import os
from typing import Dict, Any, Optional
import pandas as pd
import numpy as np
from ollama import Client

def convert_to_json_serializable(obj):
    """Convert numpy types to JSON serializable Python types"""
    if isinstance(obj, (np.integer, np.int64)):
        return int(obj)
    elif isinstance(obj, (np.floating, np.float64)):
        return float(obj)
    elif isinstance(obj, np.ndarray):
        return obj.tolist()
    elif isinstance(obj, list):
        return [convert_to_json_serializable(item) for item in obj]
    elif isinstance(obj, dict):
        return {key: convert_to_json_serializable(value) for key, value in obj.items()}
    else:
        return obj

class OllamaAIService:
    """Service for interacting with Ollama AI model for data analysis"""
    
    def __init__(self, base_url=None, model=None, api_key=None):
        self.base_url = base_url or os.getenv('OLLAMA_BASE_URL', 'https://ollama.com')
        self.model = model or os.getenv('OLLAMA_MODEL', 'gpt-oss:120b')
        self.api_key = api_key or os.getenv('OLLAMA_API_KEY', '4b0b1f305cde4e5eb0b6c3ecf05b54ac.3zl4OK8vrxoZduKZyiqWLjz5')
        self.api_url = f"{self.base_url}/api/generate"
        
        # Initialize Ollama client with API key
        self.client = Client(
            host=self.base_url,
            headers={'Authorization': self.api_key}
        )
    
    def test_connection(self):
        """Test if Ollama is running and model is available"""
        try:
            # Test connection using the client
            response = self.client.list()
            if response:
                model_names = [model['name'] for model in response.get('models', [])]
                return {
                    'connected': True,
                    'models_available': model_names,
                    'target_model_available': any(self.model in name for name in model_names)
                }
            return {'connected': False, 'error': 'No response from Ollama'}
        except Exception as e:
            return {'connected': False, 'error': str(e)}
    
    def generate_data_analysis(self, user_question: str, data_context: Dict[str, Any]) -> Dict[str, Any]:
        """
        Generate AI analysis response based on user question and data context
        
        Args:
            user_question (str): User's natural language question
            data_context (dict): Context about the data (columns, sample data, etc.)
            
        Returns:
            dict: AI analysis response
        """
        try:
            # Create comprehensive prompt for the AI
            prompt = self._create_analysis_prompt(user_question, data_context)
            
            # Query Ollama
            response = self._query_ollama(prompt)
            
            # Parse and structure the response
            structured_response = self._parse_ai_response(response, data_context)
            
            return structured_response
            
        except Exception as e:
            return {
                'success': False,
                'error': f"AI analysis failed: {str(e)}",
                'response': "I'm sorry, I encountered an error while analyzing your data. Please try again."
            }
    
    def _create_analysis_prompt(self, user_question: str, data_context: Dict[str, Any]) -> str:
        """Create a comprehensive prompt for data analysis"""
        
        # Extract key information from data context
        columns = data_context.get('columns', [])
        sample_data = data_context.get('sample_data', [])
        numeric_columns = data_context.get('numeric_columns', [])
        categorical_columns = data_context.get('categorical_columns', [])
        shape = data_context.get('shape', [0, 0])
        
        prompt = f"""You are an expert data analyst. Analyze the Excel data and answer concisely.

DATA SUMMARY:
- {shape[0]} rows × {shape[1]} columns
- Columns: {', '.join(columns)}
- Numeric: {', '.join(numeric_columns)}
- Categorical: {', '.join(categorical_columns)}

SAMPLE DATA:
{json.dumps(sample_data[:3], indent=2)}

QUESTION: {user_question}

RESPONSE REQUIREMENTS:
- Be concise and precise
- Use markdown formatting
- Provide key insights only
- Include specific numbers/percentages when relevant
- Suggest visualization ONLY if specifically asked for charts
- Format as clean markdown with headers, lists, and **bold** text

Answer the question directly with supporting data insights."""
        
        return prompt
    
    def _query_ollama(self, prompt: str) -> str:
        """Send query to Ollama API using the client"""
        try:
            messages = [
                {
                    'role': 'user',
                    'content': prompt,
                }
            ]
            
            response_content = ""
            for part in self.client.chat(self.model, messages=messages, stream=True):
                if 'message' in part and 'content' in part['message']:
                    response_content += part['message']['content']
            
            return response_content
                
        except Exception as e:
            raise Exception(f"Ollama query failed: {str(e)}")
    
    def _parse_ai_response(self, ai_response: str, data_context: Dict[str, Any]) -> Dict[str, Any]:
        """Parse and structure AI response"""
        
        # Extract visualization suggestion
        viz_keywords = {
            'bar chart': 'bar_chart',
            'bar_chart': 'bar_chart',
            'line chart': 'line_chart',
            'line_chart': 'line_chart',
            'pie chart': 'pie_chart',
            'pie_chart': 'pie_chart',
            'scatter plot': 'scatter_plot',
            'scatter_plot': 'scatter_plot',
            'area chart': 'area_chart',
            'area_chart': 'area_chart',
            'donut chart': 'donut_chart',
            'donut_chart': 'donut_chart',
            'horizontal bar': 'horizontal_bar',
            'horizontal_bar': 'horizontal_bar',
            'stacked bar': 'stacked_bar',
            'stacked_bar': 'stacked_bar',
            'multi-line': 'multi_line',
            'multi_line': 'multi_line',
            'bubble chart': 'bubble_chart',
            'bubble_chart': 'bubble_chart',
            'table': 'table',
            'show every chart': 'all_charts',
            'all charts': 'all_charts'
        }
        
        suggested_viz = 'none'
        response_lower = ai_response.lower()
        
        for keyword, viz_type in viz_keywords.items():
            if keyword in response_lower:
                suggested_viz = viz_type
                break
        
        return {
            'success': True,
            'response': ai_response,
            'suggested_visualization': suggested_viz,
            'analysis_type': self._determine_analysis_type(ai_response),
            'confidence': 'high',  # Could be enhanced with actual confidence scoring
            'metadata': {
                'model_used': self.model,
                'data_shape': data_context.get('shape', [0, 0]),
                'columns_analyzed': len(data_context.get('columns', []))
            }
        }
    
    def _determine_analysis_type(self, response: str) -> str:
        """Determine the type of analysis based on response content"""
        response_lower = response.lower()
        
        if any(word in response_lower for word in ['trend', 'time', 'over time', 'temporal']):
            return 'trend_analysis'
        elif any(word in response_lower for word in ['correlation', 'relationship', 'relate']):
            return 'correlation_analysis'
        elif any(word in response_lower for word in ['distribution', 'spread', 'frequency']):
            return 'distribution_analysis'
        elif any(word in response_lower for word in ['comparison', 'compare', 'versus', 'vs']):
            return 'comparative_analysis'
        elif any(word in response_lower for word in ['summary', 'overview', 'total', 'count']):
            return 'summary_analysis'
        else:
            return 'general_analysis'
    
    def generate_chart_config(self, data_analysis: Dict[str, Any], raw_data: pd.DataFrame) -> Optional[Dict[str, Any]]:
        """
        Generate chart configuration based on AI analysis and raw data
        
        Args:
            data_analysis (dict): AI analysis response
            raw_data (pd.DataFrame): Raw data for visualization
            
        Returns:
            dict: Chart configuration for frontend 
        """
        viz_type = data_analysis.get('suggested_visualization', 'none')
        
        if viz_type == 'none':
            return None
        
        try:
            # Basic chart config based on data
            config = {
                'type': viz_type,
                'title': 'Data Analysis Visualization',
                'data': {},
                'options': {}
            }
            
            # Generate data based on visualization type
            if viz_type == 'all_charts':
                return self._generate_all_charts_config(raw_data)
            elif viz_type == 'bar_chart':
                config.update(self._generate_bar_chart_config(raw_data))
            elif viz_type == 'line_chart':
                config.update(self._generate_line_chart_config(raw_data))
            elif viz_type == 'pie_chart':
                config.update(self._generate_pie_chart_config(raw_data))
            elif viz_type == 'scatter_plot':
                config.update(self._generate_scatter_chart_config(raw_data))
            elif viz_type == 'area_chart':
                config.update(self._generate_area_chart_config(raw_data))
            elif viz_type == 'donut_chart':
                config.update(self._generate_donut_chart_config(raw_data))
            elif viz_type == 'horizontal_bar':
                config.update(self._generate_horizontal_bar_config(raw_data))
            elif viz_type == 'stacked_bar':
                config.update(self._generate_stacked_bar_config(raw_data))
            elif viz_type == 'multi_line':
                config.update(self._generate_multi_line_config(raw_data))
            elif viz_type == 'bubble_chart':
                config.update(self._generate_bubble_chart_config(raw_data))
            elif viz_type == 'table':
                config.update(self._generate_table_config(raw_data))
            
            return config
            
        except Exception as e:
            print(f"Error generating chart config: {e}")
            return None
    
    def _generate_bar_chart_config(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Generate bar chart configuration"""
        # Simple logic: use first categorical column for x-axis, first numeric for y-axis
        categorical_cols = df.select_dtypes(include=['object']).columns
        numeric_cols = df.select_dtypes(include=['number']).columns
        
        if len(categorical_cols) > 0 and len(numeric_cols) > 0:
            x_col = categorical_cols[0]
            y_col = numeric_cols[0]
            
            # Aggregate data
            grouped = df.groupby(x_col)[y_col].sum().head(10)
            
            return {
                'data': {
                    'labels': convert_to_json_serializable(grouped.index.tolist()),
                    'datasets': [{
                        'label': y_col,
                        'data': convert_to_json_serializable(grouped.values.tolist()),
                        'backgroundColor': 'rgba(54, 162, 235, 0.6)'
                    }]
                },
                'title': f'{y_col} by {x_col}'
            }
        
        return {'data': {}, 'title': 'Bar Chart'}
    
    def _generate_line_chart_config(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Generate line chart configuration"""
        numeric_cols = df.select_dtypes(include=['number']).columns
        
        if len(numeric_cols) >= 1:
            y_col = numeric_cols[0]
            data = df[y_col].head(20).tolist()
            
            return {
                'data': {
                    'labels': list(range(1, len(data) + 1)),
                    'datasets': [{
                        'label': y_col,
                        'data': convert_to_json_serializable(data),
                        'borderColor': 'rgba(75, 192, 192, 1)',
                        'fill': False
                    }]
                },
                'title': f'{y_col} Trend'
            }
        
        return {'data': {}, 'title': 'Line Chart'}
    
    def _generate_pie_chart_config(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Generate pie chart configuration"""
        categorical_cols = df.select_dtypes(include=['object']).columns
        
        if len(categorical_cols) > 0:
            col = categorical_cols[0]
            value_counts = df[col].value_counts().head(8)
            
            return {
                'data': {
                    'labels': convert_to_json_serializable(value_counts.index.tolist()),
                    'datasets': [{
                        'data': convert_to_json_serializable(value_counts.values.tolist()),
                        'backgroundColor': [
                            '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0',
                            '#9966FF', '#FF9F40', '#FF6384', '#C9CBCF'
                        ]
                    }]
                },
                'title': f'Distribution of {col}'
            }
        
        return {'data': {}, 'title': 'Pie Chart'}
    
    def _generate_table_config(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Generate table configuration"""
        # Return first 20 rows for table display
        table_data = df.head(20).fillna('').to_dict('records')
        
        return {
            'data': {
                'columns': list(df.columns),
                'rows': table_data
            },
            'title': 'Data Table'
        }
    
    def _generate_all_charts_config(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Generate configuration for all chart types"""
        charts = []
        
        # Generate each chart type
        chart_types = [
            ('bar_chart', self._generate_bar_chart_config),
            ('line_chart', self._generate_line_chart_config),
            ('pie_chart', self._generate_pie_chart_config),
            ('scatter_plot', self._generate_scatter_chart_config),
            ('area_chart', self._generate_area_chart_config),
            ('donut_chart', self._generate_donut_chart_config),
            ('horizontal_bar', self._generate_horizontal_bar_config),
            ('stacked_bar', self._generate_stacked_bar_config),
            ('multi_line', self._generate_multi_line_config),
            ('bubble_chart', self._generate_bubble_chart_config)
        ]
        
        for chart_type, generator_func in chart_types:
            try:
                chart_config = generator_func(df)
                if chart_config and chart_config.get('data'):  # Only add valid charts
                    chart_config['chart_type'] = chart_type
                    charts.append(chart_config)
            except Exception as e:
                print(f"Error generating {chart_type}: {e}")
        
        return {
            'type': 'all_charts',
            'charts': charts,
            'title': 'All Available Charts'
        }
    
    def _generate_scatter_chart_config(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Generate scatter plot configuration"""
        numeric_cols = df.select_dtypes(include=['number']).columns
        
        if len(numeric_cols) >= 2:
            x_col = numeric_cols[0]
            y_col = numeric_cols[1]
            
            # Take sample of data for scatter plot
            sample_data = df[[x_col, y_col]].dropna().head(50)
            
            return {
                'data': {
                    'datasets': [{
                        'label': f'{y_col} vs {x_col}',
                        'data': [{'x': convert_to_json_serializable(row[x_col]), 'y': convert_to_json_serializable(row[y_col])} for _, row in sample_data.iterrows()],
                        'backgroundColor': 'rgba(255, 99, 132, 0.6)'
                    }]
                },
                'title': f'{y_col} vs {x_col} Scatter Plot'
            }
        
        return {'data': {}, 'title': 'Scatter Plot'}
    
    def _generate_area_chart_config(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Generate area chart configuration"""
        numeric_cols = df.select_dtypes(include=['number']).columns
        
        if len(numeric_cols) >= 1:
            y_col = numeric_cols[0]
            data = df[y_col].head(20).tolist()
            
            return {
                'data': {
                    'labels': list(range(1, len(data) + 1)),
                    'datasets': [{
                        'label': y_col,
                        'data': convert_to_json_serializable(data),
                        'backgroundColor': 'rgba(54, 162, 235, 0.3)',
                        'borderColor': 'rgba(54, 162, 235, 1)',
                        'fill': True
                    }]
                },
                'title': f'{y_col} Area Chart'
            }
        
        return {'data': {}, 'title': 'Area Chart'}
    
    def _generate_donut_chart_config(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Generate donut chart configuration"""
        categorical_cols = df.select_dtypes(include=['object']).columns
        
        if len(categorical_cols) > 0:
            col = categorical_cols[0]
            value_counts = df[col].value_counts().head(6)
            
            return {
                'data': {
                    'labels': convert_to_json_serializable(value_counts.index.tolist()),
                    'datasets': [{
                        'data': convert_to_json_serializable(value_counts.values.tolist()),
                        'backgroundColor': [
                            '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0',
                            '#9966FF', '#FF9F40'
                        ],
                        'cutout': '50%'  # This makes it a donut
                    }]
                },
                'title': f'Donut Chart - {col} Distribution'
            }
        
        return {'data': {}, 'title': 'Donut Chart'}
    
    def _generate_horizontal_bar_config(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Generate horizontal bar chart configuration"""
        categorical_cols = df.select_dtypes(include=['object']).columns
        numeric_cols = df.select_dtypes(include=['number']).columns
        
        if len(categorical_cols) > 0 and len(numeric_cols) > 0:
            x_col = categorical_cols[0]
            y_col = numeric_cols[0]
            
            grouped = df.groupby(x_col)[y_col].sum().head(8)
            
            return {
                'data': {
                    'labels': convert_to_json_serializable(grouped.index.tolist()),
                    'datasets': [{
                        'label': y_col,
                        'data': convert_to_json_serializable(grouped.values.tolist()),
                        'backgroundColor': 'rgba(255, 159, 64, 0.6)'
                    }]
                },
                'title': f'Horizontal Bar - {y_col} by {x_col}',
                'options': {
                    'indexAxis': 'y'
                }
            }
        
        return {'data': {}, 'title': 'Horizontal Bar Chart'}
    
    def _generate_stacked_bar_config(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Generate stacked bar chart configuration"""
        categorical_cols = df.select_dtypes(include=['object']).columns
        numeric_cols = df.select_dtypes(include=['number']).columns
        
        if len(categorical_cols) > 0 and len(numeric_cols) >= 2:
            x_col = categorical_cols[0]
            y_cols = numeric_cols[:2]
            
            grouped = df.groupby(x_col)[y_cols].sum().head(8)
            
            datasets = []
            colors = ['rgba(255, 99, 132, 0.6)', 'rgba(54, 162, 235, 0.6)']
            
            for i, col in enumerate(y_cols):
                datasets.append({
                    'label': col,
                    'data': convert_to_json_serializable(grouped[col].tolist()),
                    'backgroundColor': colors[i % len(colors)]
                })
            
            return {
                'data': {
                    'labels': convert_to_json_serializable(grouped.index.tolist()),
                    'datasets': datasets
                },
                'title': f'Stacked Bar - {" & ".join(y_cols)} by {x_col}',
                'options': {
                    'scales': {
                        'x': {'stacked': True},
                        'y': {'stacked': True}
                    }
                }
            }
        
        return {'data': {}, 'title': 'Stacked Bar Chart'}
    
    def _generate_multi_line_config(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Generate multi-line chart configuration"""
        numeric_cols = df.select_dtypes(include=['number']).columns
        
        if len(numeric_cols) >= 2:
            y_cols = numeric_cols[:3]  # Max 3 lines
            sample_data = df[y_cols].head(15)
            
            datasets = []
            colors = ['rgba(255, 99, 132, 1)', 'rgba(54, 162, 235, 1)', 'rgba(255, 205, 86, 1)']
            
            for i, col in enumerate(y_cols):
                datasets.append({
                    'label': col,
                    'data': convert_to_json_serializable(sample_data[col].tolist()),
                    'borderColor': colors[i % len(colors)],
                    'fill': False
                })
            
            return {
                'data': {
                    'labels': list(range(1, len(sample_data) + 1)),
                    'datasets': datasets
                },
                'title': f'Multi-line Chart - {" vs ".join(y_cols)}'
            }
        
        return {'data': {}, 'title': 'Multi-line Chart'}
    
    def _generate_bubble_chart_config(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Generate bubble chart configuration"""
        numeric_cols = df.select_dtypes(include=['number']).columns
        
        if len(numeric_cols) >= 3:
            x_col = numeric_cols[0]
            y_col = numeric_cols[1]
            r_col = numeric_cols[2]
            
            # Take sample of data for bubble chart
            sample_data = df[[x_col, y_col, r_col]].dropna().head(20)
            
            # Normalize bubble sizes
            max_r = sample_data[r_col].max()
            min_r = sample_data[r_col].min()
            
            bubble_data = []
            for _, row in sample_data.iterrows():
                normalized_r = ((row[r_col] - min_r) / (max_r - min_r) * 30) + 5  # Scale to 5-35
                bubble_data.append({
                    'x': convert_to_json_serializable(row[x_col]),
                    'y': convert_to_json_serializable(row[y_col]),
                    'r': convert_to_json_serializable(normalized_r)
                })
            
            return {
                'data': {
                    'datasets': [{
                        'label': f'{y_col} vs {x_col} (size: {r_col})',
                        'data': bubble_data,
                        'backgroundColor': 'rgba(75, 192, 192, 0.6)'
                    }]
                },
                'title': f'Bubble Chart - {y_col} vs {x_col} (size: {r_col})'
            }
        
        return {'data': {}, 'title': 'Bubble Chart'}