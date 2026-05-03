import React, { useState, useEffect, useRef } from 'react';
import { X, Sparkles, Send, Activity } from 'lucide-react';
import './FloatingMascot.css';

const FloatingMascot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [inputValue, setInputValue] = useState('');
  
  // 1. Setup Chat History State
  const [messages, setMessages] = useState([
    { role: 'ai', text: "Hi there! I'm your Finance Vault assistant. I can help you analyze your net worth, track your cash flow, or set new financial goals." }
  ]);

  // 2. Only use the GIF now so it runs forever
  const animatedMascot = '/ai-mascots/tim/mascot-1.gif'; 

  // Auto-focus input when opened
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // 3. The Chat Logic Engine
  const handleSendMessage = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputValue.trim()) return;

    const userText = inputValue.trim();
    
    // Add user message to chat
    setMessages(prev => [...prev, { role: 'user', text: userText }]);
    setInputValue(''); // Clear input field
    setIsTyping(true); // Show typing dots

    // Simulate AI thinking delay
    setTimeout(() => {
      setIsTyping(false);
      let botReply = "I'm still learning! Soon I'll be connected to your actual financial data to answer that.";
      
      const lowerText = userText.toLowerCase();

      // Basic Bot Responses
      if (lowerText === 'hi' || lowerText === 'hello') {
        botReply = "Hi! How are you doing today?";
      } else if (lowerText.includes('net worth')) {
        botReply = "Your net worth is calculated by subtracting your liabilities from your assets. You can view the full breakdown on your dashboard!";
      } else if (lowerText.includes('how are you')) {
        botReply = "I'm doing great, just crunching some numbers! How can I help you?";
      }

      // Add AI message to chat
      setMessages(prev => [...prev, { role: 'ai', text: botReply }]);
    }, 1200); // 1.2 second fake delay
  };

  return (
    <div className="floating-mascot-container">
      
      {isOpen && (
        <div className="fv-ai-window">
          
          <div className="fv-ai-header">
            <div className="fv-ai-header-left">
              <div className="fv-ai-icon-bg">
                <Sparkles size={16} className="fv-ai-sparkle" />
              </div>
              <div>
                <span className="fv-ai-title">Finance Vault AI</span>
                <div className="fv-ai-status">
                  <span className="fv-ai-dot"></span> Online
                </div>
              </div>
            </div>
            <button className="fv-ai-close" onClick={() => setIsOpen(false)}>
              <X size={20} />
            </button>
          </div>

          <div className="fv-ai-body">
            {/* Render all messages */}
            {messages.map((msg, index) => (
              <div key={index} className={`fv-ai-message-wrapper ${msg.role}`}>
                <div className={`fv-ai-message ${msg.role} animate-fade-in`}>
                  {msg.text}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="fv-ai-typing">
                <span className="dot"></span>
                <span className="dot"></span>
                <span className="dot"></span>
              </div>
            )}

            {messages.length === 1 && !isTyping && (
              <div className="fv-ai-suggestions animate-fade-in-delayed">
                <button 
                  className="fv-ai-pill"
                  onClick={() => { setInputValue('What is my net worth?'); }}
                >
                  <Activity size={14} /> Analyze Net Worth
                </button>
              </div>
            )}
          </div>

          {/* Form wrapper allows pressing "Enter" to send */}
          <form className="fv-ai-footer" onSubmit={handleSendMessage}>
            <input 
              ref={inputRef}
              type="text" 
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Message your financial AI..." 
              className="fv-ai-input" 
            />
            <button type="submit" className="fv-ai-send" disabled={!inputValue.trim()}>
              <Send size={16} />
            </button>
          </form>

        </div>
      )}

      {/* The Mascot Trigger */}
      <div className="mascot-trigger-wrapper">
        {!isOpen && <div className="mascot-pulse-ring"></div>}
        <button 
          className={`mascot-trigger ${isOpen ? 'active' : ''}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsOpen(!isOpen);
          }}
        >
          {/* Now it's ONLY the GIF, running continuously */}
          <img 
            src={animatedMascot} 
            alt="AI Assistant" 
            className="mascot-img"
          />
        </button>
      </div>
      
    </div>
  );
};

export default FloatingMascot;
