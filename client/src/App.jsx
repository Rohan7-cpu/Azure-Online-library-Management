import React, { useState, useEffect } from 'react';
import './App.css';

export default function App() {
  // Authentication State (Loaded from localStorage)
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('azure_library_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('azure_library_token') || '');

  // Auth Form State
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup'
  const [authForm, setAuthForm] = useState({ fullName: '', email: '', password: '' });
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Library Catalog & Loans State
  const [books, setBooks] = useState([]);
  const [activeLoans, setActiveLoans] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [activeTab, setActiveTab] = useState('catalog'); // 'catalog' | 'loans'
  const [toast, setToast] = useState(null);
  const [borrowingId, setBorrowingId] = useState(null);
  const [loading, setLoading] = useState(false);

  const genres = ['All', 'Computer Science', 'History', 'Philosophy', 'Science'];

  // When logged in, fetch catalog and user loans
  useEffect(() => {
    if (user && token) {
      loadBooks();
      loadUserLoans(token);
    }
  }, [user, token]);

  async function loadBooks() {
    setLoading(true);
    try {
      const res = await fetch('/api/books');
      const data = await res.json();
      if (data.books) {
        setBooks(data.books);
      }
    } catch (err) {
      console.error('Failed to load books:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadUserLoans(authToken) {
    if (!authToken) return;
    try {
      const res = await fetch('/api/my-loans', {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      const data = await res.json();
      if (data.loans) {
        setActiveLoans(data.loans);
      }
    } catch (err) {
      console.error('Failed to load loans:', err);
    }
  }

  function showToast(message, type = 'success') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }

  // Handle User Login
  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authForm.email, password: authForm.password })
      });

      const data = await res.json();

      if (data.success) {
        localStorage.setItem('azure_library_token', data.token);
        localStorage.setItem('azure_library_user', JSON.stringify(data.user));
        setToken(data.token);
        setUser(data.user);
        showToast(`Welcome back, ${data.user.fullName}!`, 'success');
      } else {
        setAuthError(data.message || 'Login failed. Please check your credentials.');
      }
    } catch (err) {
      setAuthError('Connection error: ' + err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  // Handle User Registration
  async function handleRegister(e) {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: authForm.fullName,
          email: authForm.email,
          password: authForm.password
        })
      });

      const data = await res.json();

      if (data.success) {
        localStorage.setItem('azure_library_token', data.token);
        localStorage.setItem('azure_library_user', JSON.stringify(data.user));
        setToken(data.token);
        setUser(data.user);
        showToast(`Account created in Cosmos DB! Welcome, ${data.user.fullName}.`, 'success');
      } else {
        setAuthError(data.message || 'Registration failed.');
      }
    } catch (err) {
      setAuthError('Connection error: ' + err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  // Handle Logout
  function handleSignOut() {
    localStorage.removeItem('azure_library_token');
    localStorage.removeItem('azure_library_user');
    setUser(null);
    setToken('');
    setActiveLoans([]);
    setAuthForm({ fullName: '', email: '', password: '' });
    showToast('Signed out successfully.', 'success');
  }

  // Borrow Book Handler
  async function handleBorrow(book) {
    if (book.availableCopies <= 0) return;
    setBorrowingId(book.id);

    try {
      const res = await fetch('/api/borrow', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ bookId: book.id, genre: book.genre })
      });

      const data = await res.json();

      if (data.success) {
        showToast(`✅ You borrowed "${book.title}"! Due in 14 days.`, 'success');
        setBooks(prev =>
          prev.map(b => (b.id === book.id ? { ...b, availableCopies: b.availableCopies - 1 } : b))
        );
        loadUserLoans(token);
      } else {
        showToast(data.message || 'Could not borrow book.', 'error');
      }
    } catch (err) {
      showToast('Error connecting to backend: ' + err.message, 'error');
    } finally {
      setBorrowingId(null);
    }
  }

  // Return Book Handler
  async function handleReturn(loan) {
    try {
      const res = await fetch('/api/return', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ borrowId: loan.id })
      });

      const data = await res.json();

      if (data.success) {
        const extra = data.isOverdue ? ` (Overdue fine: ${data.fineAmount})` : ' (No late fees)';
        showToast(`✅ "${loan.bookTitle}" returned successfully!${extra}`, 'success');

        setBooks(prev =>
          prev.map(b => (b.id === loan.bookId ? { ...b, availableCopies: b.availableCopies + 1 } : b))
        );
        loadUserLoans(token);
      } else {
        showToast(data.message || 'Could not return book.', 'error');
      }
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    }
  }

  // ==========================================
  // VIEW 1: AUTHENTICATION SCREEN (LOGIN / SIGN UP)
  // ==========================================
  if (!user) {
    return (
      <div className="auth-page">
        {toast && (
          <div className={`toast ${toast.type}`}>
            <span>{toast.message}</span>
          </div>
        )}

        <div className="auth-card">
          <div className="auth-header">
            <div className="auth-logo">📚</div>
            <h2>Azure Online Library</h2>
            <p>Access your patron account & manage books</p>
          </div>

          <div className="auth-tabs">
            <button
              className={`auth-tab-btn ${authMode === 'login' ? 'active' : ''}`}
              onClick={() => { setAuthMode('login'); setAuthError(''); }}
            >
              Sign In
            </button>
            <button
              className={`auth-tab-btn ${authMode === 'signup' ? 'active' : ''}`}
              onClick={() => { setAuthMode('signup'); setAuthError(''); }}
            >
              Create Account
            </button>
          </div>

          {authError && <div className="auth-alert error">{authError}</div>}

          {authMode === 'login' ? (
            <form className="auth-form" onSubmit={handleLogin}>
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={authForm.email}
                  onChange={e => setAuthForm({ ...authForm, email: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Password</label>
                <input
                  type="password"
                  required
                  placeholder="Enter your password"
                  value={authForm.password}
                  onChange={e => setAuthForm({ ...authForm, password: e.target.value })}
                />
              </div>

              <button type="submit" className="auth-submit-btn" disabled={authLoading}>
                {authLoading ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form className="auth-form" onSubmit={handleRegister}>
              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rohan Kumar"
                  value={authForm.fullName}
                  onChange={e => setAuthForm({ ...authForm, fullName: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={authForm.email}
                  onChange={e => setAuthForm({ ...authForm, email: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Password (Min 6 characters)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Create a secure password"
                  value={authForm.password}
                  onChange={e => setAuthForm({ ...authForm, password: e.target.value })}
                />
              </div>

              <button type="submit" className="auth-submit-btn" disabled={authLoading}>
                {authLoading ? 'Creating Account...' : 'Create Account in Cosmos DB'}
              </button>
            </form>
          )}

          <div className="auth-footer">
            <span>🔐 User profiles & encrypted passwords stored in Azure Cosmos DB</span>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // VIEW 2: LOGGED-IN LIBRARY DASHBOARD
  // ==========================================
  const filteredBooks = books.filter(b => {
    const matchesGenre = selectedGenre === 'All' || b.genre.toLowerCase() === selectedGenre.toLowerCase();
    const matchesAvailable = !availableOnly || b.availableCopies > 0;
    const s = search.toLowerCase().trim();
    const matchesSearch =
      !s ||
      b.title.toLowerCase().includes(s) ||
      b.author.toLowerCase().includes(s) ||
      b.isbn.includes(s);
    return matchesGenre && matchesAvailable && matchesSearch;
  });

  const totalCopiesAvailable = books.reduce((acc, b) => acc + (b.availableCopies || 0), 0);

  return (
    <div className="app">
      {/* Toast Alert */}
      {toast && (
        <div className={`toast ${toast.type}`}>
          <span>{toast.message}</span>
        </div>
      )}

      {/* Navbar with User Profile & Sign Out */}
      <nav className="navbar">
        <div className="nav-left">
          <div className="logo-icon">📚</div>
          <div className="logo-text">
            <h1>Azure Online Library</h1>
            <p>React • Cosmos DB • Blob Storage • App Service</p>
          </div>
        </div>

        <div className="nav-right">
          <button
            className={`nav-tab-btn ${activeTab === 'catalog' ? 'active' : ''}`}
            onClick={() => setActiveTab('catalog')}
          >
            <span>📚</span> Browse Catalog
          </button>
          <button
            className={`nav-tab-btn ${activeTab === 'loans' ? 'active' : ''}`}
            onClick={() => setActiveTab('loans')}
          >
            <span>📖</span> My Borrowed Books ({activeLoans.length})
          </button>

          <div className="user-profile-menu">
            <div className="nav-user">
              <span>👤</span>
              <span>{user.fullName}</span>
            </div>
            <button className="btn-signout" onClick={handleSignOut} title="Sign Out">
              Sign Out
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Banner */}
      <header className="hero">
        <div className="hero-tag">Logged In as {user.fullName}</div>
        <h2>Online Library Management System</h2>
        <p>Browse books, check live availability, and manage your personal loans on Microsoft Azure.</p>

        <div className="stats-grid">
          <div className="stat-box">
            <div className="stat-label">Total Titles</div>
            <div className="stat-value">{books.length} Books</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Available to Borrow</div>
            <div className="stat-value">{totalCopiesAvailable} Copies</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Your Active Loans</div>
            <div className="stat-value">{activeLoans.length} / 5 Max</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Database Engine</div>
            <div className="stat-value" style={{ fontSize: '1.05rem', marginTop: '0.4rem' }}>
              Azure Cosmos DB
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="main-wrapper">
        {activeTab === 'catalog' && (
          <div>
            <div className="controls-card">
              <div className="search-bar">
                <span>🔍</span>
                <input
                  type="text"
                  placeholder="Search by title, author, or ISBN (e.g. Clean Code, Java, Sapiens)..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="filter-row">
                <div className="genre-buttons">
                  {genres.map(genre => (
                    <button
                      key={genre}
                      className={`genre-btn ${selectedGenre === genre ? 'active' : ''}`}
                      onClick={() => setSelectedGenre(genre)}
                    >
                      {genre}
                    </button>
                  ))}
                </div>

                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={availableOnly}
                    onChange={e => setAvailableOnly(e.target.checked)}
                  />
                  Only Show Available Books
                </label>
              </div>
            </div>

            {loading ? (
              <p style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                Loading books from Azure Cosmos DB...
              </p>
            ) : filteredBooks.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem', background: 'white', borderRadius: '12px', border: '1px solid var(--border)' }}>
                <p style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  No books found matching your search.
                </p>
                <button
                  onClick={() => { setSearch(''); setSelectedGenre('All'); setAvailableOnly(false); }}
                  style={{ marginTop: '0.75rem', padding: '0.5rem 1rem', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="catalog-grid">
                {filteredBooks.map(book => (
                  <div key={book.id} className="book-card">
                    <div className="card-img-wrap">
                      <span className="genre-pill">{book.genre}</span>
                      <img src={book.coverImageURL} alt={book.title} loading="lazy" />
                    </div>

                    <div className="card-content">
                      <h3 className="book-title">{book.title}</h3>
                      <p className="book-author">By {book.author} ({book.publicationYear})</p>
                      <p className="book-meta">ISBN: {book.isbn} • Shelf: {book.shelfLocation}</p>

                      <div className={`stock-badge ${book.availableCopies > 0 ? 'stock-available' : 'stock-out'}`}>
                        <span>{book.availableCopies > 0 ? '● Available' : '● Checked Out'}</span>
                        <span>({book.availableCopies} in stock)</span>
                      </div>

                      <button
                        className="btn-action-borrow"
                        disabled={book.availableCopies <= 0 || borrowingId === book.id}
                        onClick={() => handleBorrow(book)}
                      >
                        {borrowingId === book.id
                          ? 'Checking Out...'
                          : book.availableCopies > 0
                          ? '📥 Borrow Book (14 Days)'
                          : 'Currently Checked Out'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* My Borrowed Books Tab */}
        {activeTab === 'loans' && (
          <div className="loans-panel">
            <div className="loans-panel-header">
              <h3>📖 Books Borrowed by {user.fullName}</h3>
              <p>Borrowing duration is 14 days. Overdue items incur a fine of $1.00/day.</p>
            </div>

            {activeLoans.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2.5rem' }}>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                  You currently have no borrowed books. Choose a title in the catalog to borrow!
                </p>
                <button
                  onClick={() => setActiveTab('catalog')}
                  className="nav-tab-btn active"
                  style={{ display: 'inline-flex', margin: '0 auto' }}
                >
                  Browse Catalog & Borrow Books
                </button>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="loans-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Borrow Date</th>
                      <th>Due Date</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeLoans.map(loan => {
                      const isOverdue = new Date() > new Date(loan.dueDate);
                      return (
                        <tr key={loan.id}>
                          <td style={{ fontWeight: 700 }}>{loan.bookTitle}</td>
                          <td>{new Date(loan.borrowDate).toLocaleDateString()}</td>
                          <td style={{ color: isOverdue ? 'var(--danger-text)' : 'inherit', fontWeight: 600 }}>
                            {new Date(loan.dueDate).toLocaleDateString()}
                            {isOverdue && ' (Overdue)'}
                          </td>
                          <td>
                            <span className={`status-tag ${isOverdue ? 'overdue' : 'active'}`}>
                              {isOverdue ? 'OVERDUE' : 'BORROWED'}
                            </span>
                          </td>
                          <td>
                            <button
                              className="btn-return-action"
                              onClick={() => handleReturn(loan)}
                            >
                              ↩️ Return Book
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Cloud Architecture Summary */}
        <section className="arch-grid">
          <div className="arch-card">
            <h4>1. Azure App Service</h4>
            <p>Hosts this React application build and Node.js Express API on Linux with automatic SSL.</p>
            <span className="arch-badge" style={{ color: 'var(--primary)' }}>● Web Hosting</span>
          </div>

          <div className="arch-card">
            <h4>2. Azure Cosmos DB</h4>
            <p>Stores user registrations (<code>users</code>), book metadata (<code>books</code>), and loan checkouts (<code>borrowRecords</code>).</p>
            <span className="arch-badge" style={{ color: '#0284c7' }}>● NoSQL Database</span>
          </div>

          <div className="arch-card">
            <h4>3. Azure Blob Storage</h4>
            <p>Stores and serves high-resolution book cover images directly from container <code>book-covers</code>.</p>
            <span className="arch-badge" style={{ color: '#d97706' }}>● Object Storage</span>
          </div>

          <div className="arch-card">
            <h4>4. GitHub CI/CD</h4>
            <p>Automated pipeline in <code>.github/workflows</code> that builds and deploys to Azure on git push.</p>
            <span className="arch-badge" style={{ color: '#059669' }}>● Continuous Deployment</span>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="footer">
        <p>Online Library Management System • Cloud Solutions Engineering Capstone</p>
        <p style={{ marginTop: '0.25rem', fontSize: '0.8rem' }}>
          React Frontend • Azure App Service • Azure Cosmos DB • Azure Blob Storage
        </p>
      </footer>
    </div>
  );
}
