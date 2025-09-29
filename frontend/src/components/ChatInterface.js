import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  TextField,
  Button,
  Typography,
  Paper,
  Alert,
  CircularProgress,
  Avatar,
  Chip,
  IconButton,
} from '@mui/material';
import {
  Send as SendIcon,
  Person as PersonIcon,
  SmartToy as BotIcon,
  Clear as ClearIcon,
  History as HistoryIcon,
} from '@mui/icons-material';
import { askQuestion, getQueryHistory, handleApiError } from '../services/api';

const ChatInterface = ({ fileId, selectedSheet, onVisualizationGenerated }) => {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    loadQueryHistory();
  }, [fileId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadQueryHistory = async () => {
    try {
      const response = await getQueryHistory(fileId);
      const historyMessages = response.queries.map(query => ([
        {
          id: `q-${query.id}`,
          type: 'user',
          content: query.user_question,
          timestamp: new Date(query.created_date),
        },
        {
          id: `a-${query.id}`,
          type: 'ai',
          content: query.ai_response,
          timestamp: new Date(query.created_date),
          metadata: {
            query_type: query.query_type,
            execution_time: query.execution_time,
            chart_data: query.chart_data,
            table_data: query.table_data,
          }
        }
      ])).flat();

      setMessages(historyMessages);
    } catch (err) {
      console.error('Error loading chat history:', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!inputText.trim() || loading) return;

    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: inputText.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setLoading(true);
    setError(null);

    try {
      const response = await askQuestion(
        userMessage.content,
        fileId,
        selectedSheet?.sheet_name
      );

      const aiMessage = {
        id: Date.now() + 1,
        type: 'ai',
        content: response.response,
        timestamp: new Date(),
        metadata: {
          query_type: response.analysis_type,
          execution_time: response.execution_time,
          chart_data: response.chart_data,
          table_data: response.table_data,
          suggested_visualization: response.suggested_visualization,
        }
      };

      setMessages(prev => [...prev, aiMessage]);

      // Notify parent about visualization if generated
      if (onVisualizationGenerated && (response.chart_data || response.table_data)) {
        onVisualizationGenerated(response);
      }

    } catch (err) {
      const errorInfo = handleApiError(err);
      setError(errorInfo.message);
      
      // Add error message to chat
      const errorMessage = {
        id: Date.now() + 1,
        type: 'ai',
        content: `Sorry, I encountered an error: ${errorInfo.message}`,
        timestamp: new Date(),
        isError: true,
      };
      
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setError(null);
  };

  const formatTimestamp = (timestamp) => {
    return timestamp.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const suggestedQuestions = [
    "What insights can you provide about this data?",
    "Show me the summary statistics",
    "What are the top 5 values?",
    "Create a chart showing the trends",
    "What correlations do you see?",
  ];

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', p: 2 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
        <BotIcon sx={{ mr: 1 }} />
        <Typography variant="h6" sx={{ flexGrow: 1 }}>
          AI Data Analysis Chat
        </Typography>
        <IconButton size="small" onClick={loadQueryHistory} title="Refresh History">
          <HistoryIcon />
        </IconButton>
        <IconButton size="small" onClick={clearChat} title="Clear Chat">
          <ClearIcon />
        </IconButton>
      </Box>

      {selectedSheet && (
        <Chip
          label={`Analyzing: ${selectedSheet.sheet_name}`}
          size="small"
          sx={{ mb: 2, alignSelf: 'flex-start' }}
        />
      )}

      {/* Error Alert */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Messages Area */}
      <Paper
        variant="outlined"
        sx={{
          flexGrow: 1,
          overflow: 'auto',
          p: 2,
          mb: 2,
          minHeight: 300,
          maxHeight: 400,
          backgroundColor: '#fafafa',
        }}
      >
        {messages.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <BotIcon sx={{ fontSize: 48, color: 'grey.400', mb: 2 }} />
            <Typography variant="h6" color="text.secondary" gutterBottom>
              Start a conversation about your data
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Ask questions about your Excel data and I'll provide insights and visualizations
            </Typography>
            
            {/* Suggested Questions */}
            <Box sx={{ mt: 3 }}>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Try asking:
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'center' }}>
                {suggestedQuestions.map((question, index) => (
                  <Chip
                    key={index}
                    label={question}
                    variant="outlined"
                    size="small"
                    onClick={() => setInputText(question)}
                    sx={{ cursor: 'pointer' }}
                  />
                ))}
              </Box>
            </Box>
          </Box>
        ) : (
          <Box>
            {messages.map((message) => (
              <Box
                key={message.id}
                sx={{
                  display: 'flex',
                  mb: 2,
                  alignItems: 'flex-start',
                  flexDirection: message.type === 'user' ? 'row-reverse' : 'row',
                }}
              >
                <Avatar
                  sx={{
                    bgcolor: message.type === 'user' ? 'primary.main' : 'secondary.main',
                    width: 32,
                    height: 32,
                    mx: 1,
                  }}
                >
                  {message.type === 'user' ? <PersonIcon /> : <BotIcon />}
                </Avatar>
                
                <Paper
                  elevation={1}
                  sx={{
                    p: 2,
                    maxWidth: '70%',
                    bgcolor: message.isError
                      ? 'error.light'
                      : message.type === 'user'
                      ? 'primary.light'
                      : 'background.paper',
                    color: message.type === 'user' ? 'primary.contrastText' : 'text.primary',
                  }}
                >
                  <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                    {message.content}
                  </Typography>
                  
                  <Typography
                    variant="caption"
                    sx={{
                      display: 'block',
                      mt: 1,
                      opacity: 0.7,
                    }}
                  >
                    {formatTimestamp(message.timestamp)}
                  </Typography>

                  {/* Metadata for AI messages */}
                  {message.type === 'ai' && message.metadata && !message.isError && (
                    <Box sx={{ mt: 1, display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                      {message.metadata.query_type && (
                        <Chip
                          label={message.metadata.query_type.replace('_', ' ')}
                          size="small"
                          variant="outlined"
                        />
                      )}
                      {message.metadata.suggested_visualization && message.metadata.suggested_visualization !== 'none' && (
                        <Chip
                          label={`Chart: ${message.metadata.suggested_visualization}`}
                          size="small"
                          color="primary"
                          variant="outlined"
                        />
                      )}
                      {message.metadata.execution_time && (
                        <Chip
                          label={`${message.metadata.execution_time.toFixed(2)}s`}
                          size="small"
                          variant="outlined"
                        />
                      )}
                    </Box>
                  )}
                </Paper>
              </Box>
            ))}
            
            {loading && (
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Avatar sx={{ bgcolor: 'secondary.main', width: 32, height: 32, mx: 1 }}>
                  <BotIcon />
                </Avatar>
                <Paper elevation={1} sx={{ p: 2, display: 'flex', alignItems: 'center' }}>
                  <CircularProgress size={20} sx={{ mr: 2 }} />
                  <Typography variant="body2" color="text.secondary">
                    Analyzing your data...
                  </Typography>
                </Paper>
              </Box>
            )}
          </Box>
        )}
        <div ref={messagesEndRef} />
      </Paper>

      {/* Input Form */}
      <form onSubmit={handleSubmit}>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <TextField
            fullWidth
            multiline
            maxRows={3}
            placeholder="Ask a question about your data..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={loading}
            variant="outlined"
            size="small"
          />
          <Button
            type="submit"
            variant="contained"
            disabled={loading || !inputText.trim()}
            sx={{ minWidth: 'auto', px: 2 }}
          >
            <SendIcon />
          </Button>
        </Box>
      </form>
    </Box>
  );
};

export default ChatInterface;