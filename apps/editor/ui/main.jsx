import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';

class Boundary extends React.Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  render() {
    if (this.state.err) return <div className="crash"><h2>Giao diện gặp lỗi</h2><pre>{String(this.state.err?.stack || this.state.err)}</pre><button onClick={() => location.reload()}>Tải lại (dữ liệu đã tự lưu)</button></div>;
    return this.props.children;
  }
}
createRoot(document.getElementById('root')).render(<Boundary><App /></Boundary>);
