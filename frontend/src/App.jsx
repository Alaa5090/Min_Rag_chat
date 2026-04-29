import { useState } from 'react';
import { Send, Plus, Loader2, MessageSquare, BookOpen, Database } from 'lucide-react';

function App() {
  const [question, setQuestion] = useState('');
  const [content, setContent] = useState('');
  const [chat, setChat] = useState([]);
  const [loading, setLoading] = useState(false);
  const [addingDoc, setAddingDoc] = useState(false);

  const addDocument = async (e) => {
    e.preventDefault();
    if (!content.trim()) return;
    setAddingDoc(true);
    try {
      const res = await fetch('/api/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content })
      });
      const data = await res.json();
      if (data.success) {
        alert('Document added successfully!');
        setContent('');
      } else {
        alert('Error: ' + data.error);
      }
    } catch (err) {
      alert('Failed to add document');
    } finally {
      setAddingDoc(false);
    }
  };

  const askQuestion = async (e) => {
    e.preventDefault();
    if (!question.trim()) return;
    
    const userMsg = { role: 'user', content: question };
    setChat(prev => [...prev, userMsg]);
    setQuestion('');
    setLoading(true);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question })
      });
      const data = await res.json();
      setChat(prev => [...prev, { role: 'assistant', content: data.answer, context: data.context }]);
    } catch (err) {
      setChat(prev => [...prev, { role: 'assistant', content: 'Connection error. Is the backend running?' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container">
      <nav className="navbar">
        <div className="nav-content">
          <Database size={24} className="nav-icon" />
          <h1>Mini RAG Chat</h1>
        </div>
      </nav>

      <main className="main-layout">
        {/* Management Sidebar */}
        <section className="sidebar">
          <header className="section-header">
            <BookOpen size={20} />
            <h2>Knowledge Base</h2>
          </header>
          <form onSubmit={addDocument} className="add-doc-form">
            <textarea
              placeholder="Paste document content here..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={6}
            />
            <button type="submit" disabled={addingDoc || !content}>
              {addingDoc ? <Loader2 className="animate-spin" /> : <Plus size={18} />}
              Add Document
            </button>
          </form>
          <div className="doc-hint">
            <p>Added documents are embedded and stored in D1 database for semantic search.</p>
          </div>
        </section>

        {/* Chat Area */}
        <section className="chat-container">
          <div className="messages-list">
            {chat.length === 0 && (
              <div className="empty-state">
                <MessageSquare size={48} />
                <h3>No messages yet</h3>
                <p>Start by adding documents or ask a question directly.</p>
              </div>
            )}
            {chat.map((msg, i) => (
              <div key={i} className={`message-bubble ${msg.role}`}>
                <div className="bubble-content">
                  <p>{msg.content}</p>
                  {msg.context && (
                    <div className="message-context">
                      <strong>Sources:</strong>
                      <ul>
                        {msg.context.map((ctx, ci) => (
                          <li key={ci}>{ctx.substring(0, 100)}...</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="message-bubble assistant loading">
                <Loader2 className="animate-spin" />
              </div>
            )}
          </div>

          <form onSubmit={askQuestion} className="question-form">
            <input
              type="text"
              placeholder="Ask a question about your documents..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <button type="submit" disabled={loading || !question}>
              <Send size={18} />
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}

export default App;
