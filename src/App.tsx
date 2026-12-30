import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import AnalyticsWorkspace from './AnalyticsWorkspace';
import { evaluateAttachment } from './lib/attachment-policy';
import { mergeConversationSources, readLocalConversations, writeLocalConversations } from './lib/conversation-storage';
import { ArrowUp, BarChart3, BookOpen, Brain, Check, ChevronDown, Clock3, FileText, GraduationCap, Languages, Menu, MessageSquare, Moon, MoreHorizontal, NotebookPen, Paperclip, Plus, Search, Settings2, ShieldCheck, Sparkles, Sun, X, LibraryBig, Calculator, Lightbulb, Trash2 } from 'lucide-react';

type Message = { id: string; role: 'user' | 'assistant'; text: string; time: number };
type Conversation = { id: string; title: string; messages: Message[]; updatedAt: number; storage?: 'local' | 'cloud' };
const starters = [
  { icon: Brain, title: 'Explain a difficult topic', detail: 'Break it down into simple steps', prompt: 'Explain a difficult topic to me in simple steps.' },
  { icon: FileText, title: 'Solve an exam question', detail: 'Work through it with explanations', prompt: 'Help me solve an exam question step by step.' },
  { icon: BookOpen, title: 'Make revision notes', detail: 'Turn a topic into clear study notes', prompt: 'Create concise revision notes for a topic I am studying.' },
  { icon: Lightbulb, title: 'Test my knowledge', detail: 'Practise with questions and feedback', prompt: 'Quiz me on a topic and mark my answers.' }
];
const tools = [
  { icon: FileText, label: 'Study a paper', prompt: 'I want to upload and work through a past paper.' },
  { icon: NotebookPen, label: 'Summarise notes', prompt: 'Help me summarise my study notes.' },
  { icon: Calculator, label: 'Maths help', prompt: 'Help me understand and solve a Mathematics problem.' },
  { icon: Languages, label: 'Translate', prompt: 'Help me translate a learning topic into a local language.' }
];
const makeId = () => Math.random().toString(36).slice(2, 10);

export default function App() {
  const [chats, setChats] = useState<Conversation[]>(() => readLocalConversations(localStorage));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'learning' | 'analytics'>('learning');
  const [draft, setDraft] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [dark, setDark] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [toolOpen, setToolOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const active = chats.find(c => c.id === activeId) || null;
  useEffect(() => {
    if (!writeLocalConversations(localStorage, chats)) {
      setNotice('Browser storage is full or unavailable. This session may not persist after closing the tab.');
    }
  }, [chats]);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    // Clear the previous account's in-memory conversations before loading another account.
    setChats(readLocalConversations(localStorage));
    setActiveId(null);
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.from('conversations')
        .select('id,title,updated_at,messages(id,role,content,created_at)')
        .order('updated_at', { ascending: false });
      if (error) { setNotice('Could not load cloud conversations: ' + error.message); return; }
      if (cancelled) return;
      const remote: Conversation[] = (data || []).map((row: any) => ({
        id: row.id, title: row.title, updatedAt: new Date(row.updated_at).getTime(), storage: 'cloud',
        messages: (row.messages || []).sort((a: any,b: any) => new Date(a.created_at).getTime()-new Date(b.created_at).getTime()).map((m: any) => ({
          id: m.id, role: m.role === 'assistant' ? 'assistant' : 'user', text: m.content, time: new Date(m.created_at).getTime()
        }))
      }));
      setChats(mergeConversationSources(readLocalConversations(localStorage), remote));
    })();
    return () => { cancelled = true; };
  }, [user]);
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(''), 3500); return () => window.clearTimeout(t); }, [notice]);
  const visibleChats = useMemo(() => chats.filter(c => c.title.toLowerCase().includes(query.toLowerCase()) || c.messages.some(m => m.text.toLowerCase().includes(query.toLowerCase()))).sort((a,b) => b.updatedAt-a.updatedAt), [chats,query]);

  function newChat() { setActiveView('learning'); setActiveId(null); setDraft(''); setFile(null); setMobileNav(false); }
  function chooseAttachment(candidate: File | null) {
    const decision = evaluateAttachment(candidate);
    if (!decision.accepted) {
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      setNotice(decision.message);
      return;
    }
    setFile(candidate);
    setNotice('File selected. SomaGPT does not upload or read its contents yet; only its name and basic details can be saved.');
  }
  async function send(value = draft) {
    if ((!value.trim() && !file) || isGenerating) return;
    const now = Date.now();
    const content = [value.trim(), file ? '[File selected; contents not uploaded or read: ' + file.name + ']' : ''].filter(Boolean).join('\\n');
    const message: Message = { id: makeId(), role: 'user', text: content, time: now };
    let conversationId = active?.id || null;
    const saveToAccount = Boolean(user && (!active || active.storage === 'cloud'));
    if (saveToAccount) {
      setIsGenerating(true);
      try {
        if (!conversationId) {
          const { data, error } = await supabase.from('conversations')
            .insert({ user_id: user!.id, title: (value.trim() || file?.name || 'New conversation').slice(0,48) })
            .select('id').single();
          if (error) throw error;
          conversationId = data.id;
        }
        const { error } = await supabase.from('messages').insert({
          conversation_id: conversationId, user_id: user!.id, role: 'user', content,
          attachment_metadata: file ? [{ name: file.name, size: file.size, type: file.type }] : []
        });
        if (error) throw error;
        if (active) {
          setChats(prev => prev.map(chat => chat.id === conversationId
            ? { ...chat, storage: 'cloud', messages: [...chat.messages,message], updatedAt: now }
            : chat));
        } else {
          const chat: Conversation = {
            id: conversationId!, title: (value.trim() || file?.name || 'New conversation').slice(0,48),
            messages: [message], updatedAt: now, storage: 'cloud'
          };
          setChats(prev => [chat,...prev]); setActiveId(conversationId);
        }
        setNotice('Message saved to your SomaGPT account.');
      } catch (error: any) {
        setNotice('Could not save to your account: ' + (error?.message || 'Please try again.'));
      } finally { setIsGenerating(false); }
    } else {
      if (active) setChats(prev => prev.map(chat => chat.id === active.id ? { ...chat, messages: [...chat.messages,message], updatedAt: now, storage: 'local' } : chat));
      else {
        const chat: Conversation = {
          id: makeId(), title: (value.trim() || file?.name || 'New conversation').slice(0,48),
          messages: [message], updatedAt: now, storage: 'local'
        };
        setChats(prev => [chat,...prev]); setActiveId(chat.id);
      }
      setNotice(user
        ? 'This conversation stays on this device. Start a new chat to save messages to your account.'
        : 'Message saved in this browser. Sign in to sync new conversations across devices.');
    }
    setDraft(''); setFile(null); setToolOpen(false); if (fileRef.current) fileRef.current.value = '';
  }
  async function submitAuth(e: FormEvent) {
    e.preventDefault(); setAuthBusy(true);
    try {
      const result = authMode === 'signup'
        ? await supabase.auth.signUp({ email: authEmail.trim(), password: authPassword })
        : await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword });
      if (result.error) throw result.error;
      if (authMode === 'signup' && !result.data.session) setNotice('Check your email to confirm your SomaGPT account, then sign in.');
      else { setNotice('You are signed in. Syncing your conversations.'); setAuthOpen(false); }
    } catch (error: any) { setNotice(error?.message || 'Authentication failed.'); }
    finally { setAuthBusy(false); }
  }
  function prompt(value: string) { setActiveView('learning'); setDraft(value); setMobileNav(false); window.setTimeout(() => textRef.current?.focus(), 0); }
  async function removeChat(id: string) {
    const target = chats.find(chat => chat.id === id);
    if (target?.storage === 'cloud' && user) {
      const { error } = await supabase.from('conversations').delete().eq('id', id);
      if (error) { setNotice('Could not delete this account conversation: ' + error.message); return; }
    }
    setChats(prev => prev.filter(chat => chat.id !== id));
    if (activeId === id) setActiveId(null);
  }

  return <div className={'app-shell' + (dark ? ' theme-dark' : '')}>
    <aside className={'sidebar' + (mobileNav ? ' sidebar-open' : '') + (collapsed ? ' sidebar-collapsed' : '')}>
      <div className="sidebar-head">
        <button className="brand" onClick={newChat}><span className="brand-symbol"><img src="/soma-mark.svg" alt="" aria-hidden="true"/></span><span className="brand-copy"><strong>SomaGPT</strong><small>Learn without limits</small></span></button>
        <button className="icon-btn collapse-btn" onClick={() => setCollapsed(v => !v)} aria-label="Collapse sidebar"><MoreHorizontal size={19}/></button>
        <button className="icon-btn mobile-close" onClick={() => setMobileNav(false)} aria-label="Close navigation"><X size={19}/></button>
      </div>
      <button className="new-chat-btn" onClick={newChat}><Plus size={17}/><span>New chat</span></button>
      <button className="side-search" onClick={() => { setSearchOpen(v => !v); setQuery(''); }}><Search size={16}/><span>Search conversations</span></button>
      {searchOpen && <div className="search-field"><input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Search chats..."/><button onClick={() => setSearchOpen(false)}><X size={14}/></button></div>}
      <div className="section-label">YOUR SPACE</div>
      <button className="side-link" onClick={() => prompt('Help me discover learning materials for my subject.')}><LibraryBig size={17}/><span>Discover learning</span></button>
      <button className="side-link" onClick={() => prompt('Help me prepare for my upcoming exams.')}><GraduationCap size={17}/><span>Exam preparation</span></button>
      <button className="side-link" onClick={() => prompt('Help me plan and organise a school project.')}><NotebookPen size={17}/><span>My projects</span></button>
      <button className={'side-link' + (activeView === 'analytics' ? ' side-link-selected' : '')} onClick={() => { setActiveView('analytics'); setMobileNav(false); }} aria-current={activeView === 'analytics' ? 'page' : undefined}><BarChart3 size={17}/><span>School analytics</span></button>
      <div className="history-heading"><span>RECENT CHATS</span><button onClick={() => setSearchOpen(true)}><Search size={14}/></button></div>
      <div className="chat-history">{visibleChats.length ? visibleChats.map(c => <div className={'history-row' + (c.id === activeId ? ' selected' : '')} key={c.id}><button className="history-title" onClick={() => { setActiveView('learning'); setActiveId(c.id); setMobileNav(false); }}><MessageSquare size={14}/><span>{c.title}</span></button><button className="delete-chat" onClick={() => removeChat(c.id)} aria-label="Delete conversation"><Trash2 size={13}/></button></div>) : <p className="empty-history">{query ? 'No matching conversations' : 'Your conversations will appear here.'}</p>}</div>
      <div className="sidebar-bottom">
        <div className="plan-card"><span className="plan-icon"><GraduationCap size={18}/></span><span><strong>Free plan</strong><small>Learning starts here</small></span><ChevronDown size={14}/></div>
        <button className="side-link" onClick={() => setSettingsOpen(true)}><Settings2 size={17}/><span>Settings</span></button>
        <div className="profile-row"><span className="profile-avatar">S</span><span><strong>{user?.email || 'Student'}</strong><small>{user ? 'Synced account' : 'Personal workspace'}</small></span></div>
      </div>
    </aside>
    {mobileNav && <button className="nav-scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation"/>}
    <main className="workspace">
      <header className="topbar">
        <div className="top-left"><button className="icon-btn mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={20}/></button><span className="model-dot"/><strong>{activeView === 'analytics' ? 'Soma Analytics' : 'SomaGPT'}</strong><span className="model-sub">{activeView === 'analytics' ? 'School management' : 'Learning assistant'}</span><ChevronDown size={14}/></div>
        <div className="top-actions"><span className="secure-label"><ShieldCheck size={14}/> {activeView === 'analytics' ? 'Sample preview' : 'Learning space'}</span><button className="icon-btn" onClick={() => setDark(v => !v)} aria-label="Toggle theme">{dark ? <Sun size={18}/> : <Moon size={18}/>}</button><button className={activeView === 'analytics' ? 'share-btn analytics-back-btn' : 'share-btn'} onClick={() => activeView === 'analytics' ? setActiveView('learning') : setNotice('Conversation sharing will be available with account integration.')}>{activeView === 'analytics' ? 'Back to learning' : 'Share'}</button></div>
      </header>
      <section className={'chat-stage' + (active ? ' has-chat' : '') + (activeView === 'analytics' ? ' analytics-stage' : '')}>
        {activeView === 'analytics' ? <AnalyticsWorkspace /> : !active ? <div className="welcome">
          <div className="hero-art"><img className="hero-photo" src="https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=160&q=80" alt="Students learning together" loading="lazy"/><div className="orbit orbit-a"/><div className="orbit orbit-b"/><div className="hero-core"><span/><i/><b/></div><i className="sparkle s1">✦</i><i className="sparkle s2">✧</i><i className="sparkle s3">✦</i></div>
          <div className="eyebrow"><Sparkles size={13}/> YOUR AI LEARNING COMPANION</div>
          <h1>Curiosity starts<br/><em>with a question.</em></h1>
          <p className="welcome-copy">Learn at your pace. Ask anything, understand difficult ideas and make progress with a little help from SomaGPT.</p>
          <div className="starter-grid">{starters.map(({icon:Icon,title,detail,prompt:p}) => <button className="starter-card" key={title} onClick={() => prompt(p)}><span className="starter-icon"><Icon size={18}/></span><span className="starter-text"><strong>{title}</strong><small>{detail}</small></span><ArrowUp className="starter-arrow" size={15}/></button>)}</div>
          <div className="quick-tools"><span>TRY A TOOL</span>{tools.map(({icon:Icon,label,prompt:p}) => <button key={label} onClick={() => prompt(p)}><Icon size={14}/>{label}</button>)}</div>
        </div> : <div className="conversation">{active.messages.map(m => <article className={'message-row ' + m.role} key={m.id}><span className={m.role === 'assistant' ? 'assistant-avatar' : 'user-avatar'}>{m.role === 'assistant' ? 'S' : 'U'}</span><div className="message-content"><div className="message-meta"><strong>{m.role === 'assistant' ? 'SomaGPT' : 'You'}</strong><time>{new Date(m.time).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</time></div><p>{m.text}</p></div></article>)}<div className="backend-note"><Sparkles size={15}/><div><strong>Your message is saved.</strong><span>{active.storage === 'cloud' ? 'This conversation is saved to your account. AI lesson generation is the next integration.' : user ? 'This is a device-only conversation. Start a new chat to save new messages to your account.' : 'This conversation is saved in this browser. Sign in to sync new conversations across devices.'}</span></div></div></div>}
      </section>
      {activeView === 'learning' && <>
      <div className="composer-wrap">
        <div className="composer">
          {file && <div className="file-chip"><FileText size={15}/><span>{file.name}</span><small>{(file.size/1048576).toFixed(1)} MB</small><button onClick={() => setFile(null)} aria-label="Remove attachment"><X size={13}/></button></div>}
          <textarea ref={textRef} rows={1} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => {if(e.key === 'Enter' && !e.shiftKey){e.preventDefault();send();}}} placeholder="Message SomaGPT..." aria-label="Message SomaGPT"/>
          <div className="composer-bottom"><div className="composer-left"><input ref={fileRef} type="file" hidden accept=".pdf,.txt,.csv,.docx" onChange={e => chooseAttachment(e.target.files?.[0] || null)}/><button className="composer-action" onClick={() => fileRef.current?.click()}><Plus size={18}/><span>Attach</span></button><div className="tool-wrap"><button className="composer-action" onClick={() => setToolOpen(v => !v)}><Sparkles size={15}/><span>Tools</span><ChevronDown size={12}/></button>{toolOpen && <div className="tool-popover">{tools.map(({icon:Icon,label,prompt:p}) => <button key={label} onClick={() => {prompt(p);setToolOpen(false);}}><Icon size={15}/>{label}</button>)}</div>}</div></div><div className="composer-right"><span>Enter to send · Shift + Enter for new line</span><button className="send-btn" disabled={!draft.trim() && !file} onClick={() => send()} aria-label="Send message"><ArrowUp size={19}/></button></div></div>
        </div>
        <p className="disclaimer">SomaGPT can make mistakes. Verify important information with your teacher and official learning materials.</p>
      </div>
      <footer className="workspace-footer"><span>Made for learners across East Africa</span><span><ShieldCheck size={12}/> Your learning space</span></footer>
      </>}
    </main>
    {isGenerating && <div className="lesson-loader" role="status" aria-live="polite"><div className="loader-mark"><span/><span/><span/></div><strong>Saving your conversation</strong><small>Syncing securely to your account…</small></div>}
    {authOpen && <div className="modal-shade" onClick={() => setAuthOpen(false)}><section className="settings-modal auth-modal" onClick={e => e.stopPropagation()}><div className="modal-head"><div><small>SOMAGPT ACCOUNT</small><h2>{authMode === 'signin' ? 'Welcome back' : 'Create your account'}</h2></div><button className="icon-btn" onClick={() => setAuthOpen(false)}><X size={18}/></button></div><p className="auth-intro">Save your learning conversations and access them across your devices.</p><form onSubmit={submitAuth} className="auth-form"><label>Email address<input type="email" required autoComplete="email" value={authEmail} onChange={e => setAuthEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" required minLength={8} autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'} value={authPassword} onChange={e => setAuthPassword(e.target.value)} placeholder="At least 8 characters"/></label><button className="auth-submit" disabled={authBusy}>{authBusy ? 'Please wait…' : authMode === 'signin' ? 'Sign in' : 'Create account'}</button></form><button className="auth-switch" onClick={() => setAuthMode(mode => mode === 'signin' ? 'signup' : 'signin')}>{authMode === 'signin' ? 'New to SomaGPT? Create an account' : 'Already have an account? Sign in'}</button><p className="auth-footnote">Email confirmation may be required by account settings.</p></section></div>}
    {notice && <div className="toast" role="status"><Check size={15}/>{notice}</div>}
    {settingsOpen && <div className="modal-shade" onClick={() => setSettingsOpen(false)}><section className="settings-modal" onClick={e => e.stopPropagation()}><div className="modal-head"><div><small>PREFERENCES</small><h2>Settings</h2></div><button className="icon-btn" onClick={() => setSettingsOpen(false)}><X size={18}/></button></div><div className="setting-row"><span><strong>Appearance</strong><small>Choose a comfortable reading theme</small></span><button onClick={() => setDark(v => !v)}>{dark ? 'Dark' : 'Light'} <ChevronDown size={13}/></button></div><div className="setting-row"><span><strong>Language</strong><small>Interface language</small></span><b>English</b></div><div className="setting-row"><span><strong>Conversation storage</strong><small>Device-only chats stay local; signed-in chats stay in your account</small></span><b>Separate</b></div><p className="settings-note"><ShieldCheck size={14}/> Your conversations are protected by database Row Level Security.</p></section></div>}
  </div>;
}
