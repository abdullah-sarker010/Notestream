import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Plus, 
  Search, 
  LogOut, 
  FileText, 
  Image as ImageIcon, 
  Paperclip, 
  Trash2, 
  X, 
  ChevronLeft,
  Save,
  Loader2,
  User as UserIcon,
  Lock,
  Mail,
  Bold,
  Italic,
  List,
  ListOrdered,
  Link as LinkIcon
} from "lucide-react";
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import { cn } from "./lib/utils";
import { supabase } from "./lib/supabase";
import { User } from "@supabase/supabase-js";

// --- Types ---

interface Attachment {
  id: string;
  filename: string;
  path: string;
  mimeType: string;
}

interface Note {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
  attachments: Attachment[];
}

// --- Main App Component ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-stone-50">
        <Loader2 className="w-8 h-8 animate-spin text-stone-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 font-sans selection:bg-stone-200">
      <Dashboard 
        user={user} 
        onLogout={() => setUser(null)} 
        onAuthRequired={() => setShowAuthModal(true)}
      />
      
      <AnimatePresence>
        {showAuthModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/20 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md"
            >
              <button 
                onClick={() => setShowAuthModal(false)}
                className="absolute right-4 top-4 p-2 text-stone-400 hover:text-stone-900 z-10"
              >
                <X className="w-5 h-5" />
              </button>
              <AuthPage onAuthSuccess={(u) => {
                setUser(u);
                setShowAuthModal(false);
              }} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Auth Components ---

function AuthPage({ onAuthSuccess }: { onAuthSuccess: (u: User) => void }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
      }
    } catch (err: any) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl shadow-xl border border-stone-200 p-8">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-semibold tracking-tight mb-2">NoteStream</h1>
        <p className="text-stone-500 text-sm">
          {isLogin ? "Welcome back to your digital garden" : "Start your creative journey today"}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 ml-1">Email</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input 
              type="email" 
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-200 transition-all"
              placeholder="you@example.com"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wider text-stone-400 ml-1">Password</label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input 
              type="password" 
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-200 transition-all"
              placeholder="••••••••"
            />
          </div>
        </div>

        {error && <p className="text-red-500 text-xs mt-2 ml-1">{error}</p>}

        <button 
          type="submit" 
          disabled={loading}
          className="w-full py-3 bg-stone-900 text-white rounded-xl font-medium hover:bg-stone-800 transition-colors disabled:opacity-50 flex items-center justify-center"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (isLogin ? "Sign In" : "Create Account")}
        </button>
      </form>

      <div className="mt-6 text-center">
        <button 
          onClick={() => setIsLogin(!isLogin)}
          className="text-sm text-stone-500 hover:text-stone-900 transition-colors"
        >
          {isLogin ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}

// --- Dashboard Component ---

function Dashboard({ user, onLogout, onAuthRequired }: { user: User | null; onLogout: () => void; onAuthRequired: () => void }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [search, setSearch] = useState("");
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  useEffect(() => {
    if (user) {
      fetchNotes();
    } else {
      setNotes([]);
      setSelectedNoteId(null);
    }
  }, [user]);

  const fetchNotes = async () => {
    const { data, error } = await supabase
      .from('notes')
      .select(`
        *,
        attachments (*)
      `)
      .order('updated_at', { ascending: false });
    
    if (!error && data) {
      setNotes(data.map((n: any) => ({
        ...n,
        updatedAt: n.updated_at,
        attachments: n.attachments.map((a: any) => ({
          ...a,
          mimeType: a.mime_type
        }))
      })));
    }
  };

  const handleCreateNote = async () => {
    if (!user) {
      onAuthRequired();
      return;
    }
    setIsCreating(true);
    const { data, error } = await supabase
      .from('notes')
      .insert([{ user_id: user.id, title: "New Note", content: "" }])
      .select()
      .single();
    
    if (!error && data) {
      await fetchNotes();
      setSelectedNoteId(data.id);
    }
    setIsCreating(false);
  };

  const handleDeleteNote = async (id: string) => {
    if (!confirm("Are you sure you want to delete this note?")) return;
    const { error } = await supabase.from('notes').delete().eq('id', id);
    if (!error) {
      if (selectedNoteId === id) setSelectedNoteId(null);
      fetchNotes();
    }
  };

  const filteredNotes = notes.filter(n => 
    n.title.toLowerCase().includes(search.toLowerCase()) || 
    n.content.toLowerCase().includes(search.toLowerCase())
  );

  const selectedNote = notes.find(n => n.id === selectedNoteId);

  return (
    <div className="flex h-screen overflow-hidden relative">
      {/* Top Right Auth/Profile Button */}
      <div className="absolute top-6 right-6 z-40">
        {user ? (
          <div className="relative">
            <button 
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 px-3 py-2 bg-white border border-stone-200 rounded-full shadow-sm hover:shadow-md transition-all group"
            >
              <div className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 group-hover:bg-stone-200 transition-colors">
                <UserIcon className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium pr-1 max-w-[120px] truncate">{user.email}</span>
            </button>
            
            <AnimatePresence>
              {showProfileMenu && (
                <motion.div 
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute right-0 mt-2 w-48 bg-white border border-stone-200 rounded-2xl shadow-xl p-2"
                >
                  <div className="px-3 py-2 border-b border-stone-100 mb-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">Account</p>
                    <p className="text-xs text-stone-600 truncate">{user.email}</p>
                  </div>
                  <button 
                    onClick={() => {
                      supabase.auth.signOut();
                      onLogout();
                      setShowProfileMenu(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <button 
            onClick={onAuthRequired}
            className="px-6 py-2.5 bg-stone-900 text-white rounded-full text-sm font-medium hover:bg-stone-800 transition-all shadow-lg shadow-stone-900/10"
          >
            Sign In
          </button>
        )}
      </div>

      {/* Sidebar */}
      <aside className={cn(
        "w-full md:w-80 flex-shrink-0 border-r border-stone-200 bg-white flex flex-col transition-all duration-300",
        selectedNoteId ? "hidden md:flex" : "flex"
      )}>
        <div className="p-6 border-bottom border-stone-100">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold tracking-tight">NoteStream</h2>
          </div>
          
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input 
              type="text"
              placeholder="Search notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-stone-50 border border-stone-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-stone-100"
            />
          </div>

          <button 
            onClick={handleCreateNote}
            disabled={isCreating}
            className="w-full py-2.5 bg-stone-900 text-white rounded-lg text-sm font-medium flex items-center justify-center gap-2 hover:bg-stone-800 transition-colors disabled:opacity-50"
          >
            {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            New Note
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-6 space-y-1">
          {!user ? (
             <div className="text-center py-12 px-6">
                <div className="w-12 h-12 bg-stone-50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Lock className="w-5 h-5 text-stone-300" />
                </div>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Sign in to see your notes and start creating.
                </p>
             </div>
          ) : filteredNotes.length === 0 ? (
            <div className="text-center py-12 px-4">
              <p className="text-sm text-stone-400">No notes found</p>
            </div>
          ) : (
            filteredNotes.map(note => (
              <button
                key={note.id}
                onClick={() => setSelectedNoteId(note.id)}
                className={cn(
                  "w-full text-left p-4 rounded-xl transition-all group relative",
                  selectedNoteId === note.id ? "bg-stone-100" : "hover:bg-stone-50"
                )}
              >
                <h3 className="font-medium text-sm mb-1 truncate pr-6">{note.title}</h3>
                <p className="text-xs text-stone-400 line-clamp-2 leading-relaxed">
                  {note.content || "No content"}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  {note.attachments.length > 0 && (
                    <span className="flex items-center gap-1 text-[10px] text-stone-400 bg-stone-200/50 px-1.5 py-0.5 rounded">
                      <Paperclip className="w-2.5 h-2.5" />
                      {note.attachments.length}
                    </span>
                  )}
                  <span className="text-[10px] text-stone-300">
                    {new Date(note.updatedAt).toLocaleDateString()}
                  </span>
                </div>
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteNote(note.id);
                  }}
                  className="absolute right-3 top-4 p-1 text-stone-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Editor Area */}
      <main className={cn(
        "flex-1 bg-stone-50 flex flex-col transition-all duration-300",
        !selectedNoteId ? "hidden md:flex" : "flex"
      )}>
        <AnimatePresence mode="wait">
          {selectedNote ? (
            <motion.div 
              key={selectedNote.id}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="h-full flex flex-col"
            >
              <NoteEditor 
                note={selectedNote} 
                onUpdate={fetchNotes} 
                onBack={() => setSelectedNoteId(null)} 
              />
            </motion.div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-stone-400 p-8 text-center">
              <div className="w-16 h-16 bg-white rounded-2xl shadow-sm border border-stone-100 flex items-center justify-center mb-4">
                <FileText className="w-8 h-8 text-stone-200" />
              </div>
              <h3 className="text-lg font-medium text-stone-900 mb-1">
                {user ? "Select a note to read" : "Welcome to NoteStream"}
              </h3>
              <p className="text-sm max-w-xs">
                {user 
                  ? "Choose a note from the sidebar or create a new one to get started."
                  : "Sign in to start capturing your ideas and organizing your digital garden."}
              </p>
              {!user && (
                <button 
                  onClick={onAuthRequired}
                  className="mt-6 px-6 py-2 bg-stone-900 text-white rounded-full text-sm font-medium hover:bg-stone-800 transition-all"
                >
                  Get Started
                </button>
              )}
            </div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

// --- Note Editor Component ---

function NoteEditor({ note, onUpdate, onBack }: { note: Note; onUpdate: () => void; onBack: () => void }) {
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');

  useEffect(() => {
    setTitle(note.title);
    setContent(note.content);
  }, [note.id]);

  const modules = {
    toolbar: [
      [{ 'header': [1, 2, 3, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ 'list': 'ordered' }, { 'list': 'bullet' }],
      ['link', 'blockquote', 'code-block'],
      ['clean']
    ],
  };

  const formats = [
    'header',
    'bold', 'italic', 'underline', 'strike',
    'list', 'bullet',
    'link', 'blockquote', 'code-block'
  ];

  const handleSave = async () => {
    setIsSaving(true);
    const { error } = await supabase
      .from('notes')
      .update({ title, content, updated_at: new Date().toISOString() })
      .eq('id', note.id);
    
    if (!error) await onUpdate();
    setIsSaving(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`;
    const filePath = `${fileName}`;

    try {
      const { error: uploadError } = await supabase.storage
        .from('attachments')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('attachments')
        .getPublicUrl(filePath);

      const { error: dbError } = await supabase
        .from('attachments')
        .insert([{
          note_id: note.id,
          filename: file.name,
          path: publicUrl,
          mime_type: file.type
        }]);

      if (dbError) throw dbError;

      await onUpdate();
    } catch (err) {
      alert("Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-white md:bg-transparent">
      {/* Header */}
      <header className="p-4 md:p-6 flex items-center justify-between border-b border-stone-100 bg-white">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="md:hidden p-2 -ml-2 text-stone-400 hover:text-stone-900"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-2 bg-stone-50 p-1 rounded-lg">
            <button 
              onClick={() => setViewMode('edit')}
              className={cn(
                "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                viewMode === 'edit' ? "bg-white shadow-sm text-stone-900" : "text-stone-400 hover:text-stone-600"
              )}
            >
              Edit
            </button>
            <button 
              onClick={() => setViewMode('preview')}
              className={cn(
                "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                viewMode === 'preview' ? "bg-white shadow-sm text-stone-900" : "text-stone-400 hover:text-stone-600"
              )}
            >
              Preview
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <label className="cursor-pointer p-2 text-stone-400 hover:text-stone-900 transition-colors">
            <input type="file" className="hidden" onChange={handleFileUpload} disabled={isUploading} />
            {isUploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Paperclip className="w-5 h-5" />}
          </label>
          <button 
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-2 px-4 py-2 bg-stone-900 text-white rounded-lg text-sm font-medium hover:bg-stone-800 transition-colors disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span className="hidden sm:inline">Save</span>
          </button>
        </div>
      </header>

      {/* Editor Content */}
      <div className="flex-1 overflow-y-auto p-6 md:p-12 max-w-4xl mx-auto w-full">
        <input 
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Note Title"
          className="w-full text-4xl font-bold tracking-tight mb-8 focus:outline-none placeholder:text-stone-200"
        />

        {viewMode === 'edit' ? (
          <div className="quill-container">
            <ReactQuill 
              theme="snow"
              value={content}
              onChange={setContent}
              modules={modules}
              formats={formats}
              placeholder="Start writing your thoughts..."
              className="h-[calc(100vh-450px)] mb-12"
            />
          </div>
        ) : (
          <div className="prose prose-stone max-w-none min-h-[calc(100vh-450px)]">
            <div dangerouslySetInnerHTML={{ __html: content || "<p><em>No content to preview</em></p>" }} />
          </div>
        )}

        {/* Attachments Section */}
        {note.attachments.length > 0 && (
          <div className="mt-12 pt-12 border-t border-stone-100">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-6">Attachments</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {note.attachments.map(file => (
                <div key={file.id} className="group relative bg-stone-50 border border-stone-100 rounded-2xl p-4 flex items-center gap-4 hover:bg-stone-100 transition-colors">
                  <div className="w-12 h-12 bg-white rounded-xl shadow-sm border border-stone-100 flex items-center justify-center flex-shrink-0">
                    {file.mimeType.startsWith('image/') ? (
                      <ImageIcon className="w-6 h-6 text-stone-400" />
                    ) : (
                      <FileText className="w-6 h-6 text-stone-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{file.filename}</p>
                    <p className="text-[10px] text-stone-400 uppercase tracking-tight">{file.mimeType?.split('/')[1]}</p>
                  </div>
                  <a 
                    href={file.path} 
                    target="_blank" 
                    rel="noreferrer"
                    className="p-2 text-stone-400 hover:text-stone-900 transition-colors"
                  >
                    <Plus className="w-5 h-5 rotate-45" />
                  </a>
                  
                  {file.mimeType.startsWith('image/') && (
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity">
                       <img 
                        src={file.path} 
                        alt={file.filename} 
                        className="absolute right-4 top-1/2 -translate-y-1/2 w-16 h-16 object-cover rounded-lg shadow-lg border-2 border-white"
                        referrerPolicy="no-referrer"
                       />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
