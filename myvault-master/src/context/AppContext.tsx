'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { FolderItem, FileItem, TodoItem, ThemeMode } from '@/types';
import { INITIAL_FOLDERS, INITIAL_FILES, INITIAL_TODOS } from '@/data/seedData';
import { supabase } from '@/lib/supabase';

interface AppContextValue {
  isAuthenticated: boolean;
  themeMode: ThemeMode;
  folders: FolderItem[];
  files: FileItem[];
  todos: TodoItem[];
  hydrated: boolean;
  login: (pin: string) => boolean;
  logout: () => void;
  toggleTheme: () => void;
  addFolder: (folder: Omit<FolderItem, 'id' | 'createdAt'>) => void;
  deleteFolder: (id: string) => void;
  addFile: (file: Omit<FileItem, 'id' | 'updatedAt'>) => void;
  deleteFile: (id: string) => void;
  updateFileNotes: (fileId: string, notes: string) => void;
  addTodo: (title: string, reminderAt?: string, list?: string) => void;
  todoLists: string[];
  addTodoList: (name: string) => void;
  deleteTodoList: (name: string) => void;
  toggleTodo: (id: string) => void;
  deleteTodo: (id: string) => void;
  updateTodoReminder: (id: string, reminderAt?: string) => void;
  markReminderTriggered: (id: string) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const STORAGE_KEYS = {
  AUTH: 'pfp_auth_v1',
  THEME: 'pfp_theme_v1',
  FOLDERS: 'pfp_folders_v1',
  FILES: 'pfp_files_v1',
  TODOS: 'pfp_todos_v1',
  TODO_LISTS: 'pfp_todo_lists_v1',
};

const ALLOWED_PINS = ['2006', '2506', '0925'];

function report(action: string, message: string) {
  console.error(`[Supabase] ${action}:`, message);
  window.alert(`${action}: ${message}`);
}

// Supabase queries are only sent when awaited or .then() is called
function run(query: PromiseLike<{ error: { message: string } | null }>, action: string) {
  query.then(({ error }) => {
    if (error) report(action, error.message);
  });
}

function removeStored(items: FileItem[]) {
  const paths = items
    .map((f) => f.dataUrl?.split('/object/public/files/')[1])
    .filter((p): p is string => Boolean(p));
  if (supabase && paths.length) void supabase.storage.from('files').remove(paths).then();
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
  const [folders, setFolders] = useState<FolderItem[]>(supabase ? [] : INITIAL_FOLDERS);
  const [files, setFiles] = useState<FileItem[]>(supabase ? [] : INITIAL_FILES);
  const [todos, setTodos] = useState<TodoItem[]>(supabase ? [] : INITIAL_TODOS);

  const [todoLists, setTodoLists] = useState<string[]>([]);

  useEffect(() => {
    try {
      const savedAuth = localStorage.getItem(STORAGE_KEYS.AUTH);
      const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) as ThemeMode | null;
      const savedFolders = localStorage.getItem(STORAGE_KEYS.FOLDERS);
      const savedFiles = localStorage.getItem(STORAGE_KEYS.FILES);
      const savedTodos = localStorage.getItem(STORAGE_KEYS.TODOS);

      const savedLists = localStorage.getItem(STORAGE_KEYS.TODO_LISTS);
      if (!supabase && savedLists) setTodoLists(JSON.parse(savedLists));
      if (savedAuth === 'true') setIsAuthenticated(true);
      if (savedTheme === 'dark' || savedTheme === 'light') setThemeMode(savedTheme);
      if (!supabase && savedFolders) setFolders(JSON.parse(savedFolders));
      if (!supabase && savedFiles) setFiles(JSON.parse(savedFiles));
      if (!supabase && savedTodos) setTodos(JSON.parse(savedTodos));
    } catch {
      // Fallback to defaults if localStorage is unavailable or corrupted
    } finally {
      setHydrated(true);
    }

    // Alert only once: closing an alert refocuses the window, which reloads
    let warned = false;
    const warn = (message: string) => {
      if (!warned) report('Could not load data', message);
      warned = true;
    };
    const load = () => {
      if (!supabase) return;
      // Loaded separately so a missing table doesn't block everything else
      supabase
        .from('todo_lists')
        .select('name')
        .order('created_at')
        .then(({ data, error }) => {
          if (error) warn(error.message);
          else setTodoLists(data.map((r) => r.name));
        });
      Promise.all([
        supabase.from('folders').select('*').order('created_at', { ascending: false }),
        supabase.from('files').select('*').order('updated_at', { ascending: false }),
        supabase.from('todos').select('*').order('created_at', { ascending: false }),
      ])
        .then(([foldersRes, filesRes, todosRes]) => {
          const failed = foldersRes.error || filesRes.error || todosRes.error;
          if (failed) warn(failed.message);
          if (!foldersRes.error && foldersRes.data) {
            setFolders(
              foldersRes.data.map((r) => ({
                id: r.id,
                name: r.name,
                subject: r.subject,
                description: r.description,
                color: r.color,
                createdAt: r.created_at,
              }))
            );
          }
          if (!filesRes.error && filesRes.data) {
            setFiles(
              filesRes.data.map((r) => ({
                id: r.id,
                folderId: r.folder_id,
                name: r.name,
                type: r.type,
                size: r.size,
                updatedAt: r.updated_at,
                dataUrl: r.data_url ?? undefined,
                slides: r.slides ?? undefined,
                notes: r.notes || '',
              }))
            );
          }
          if (!todosRes.error && todosRes.data) {
            setTodos(
              todosRes.data.map((r) => ({
                id: r.id,
                title: r.title,
                list: r.list_name,
                completed: r.completed,
                createdAt: r.created_at,
                reminderAt: r.reminder_at ?? undefined,
                reminderTriggered: r.reminder_triggered,
              }))
            );
          }
        })
        .catch((e) => warn(String(e)));
    };

    load();
    // Pick up changes made on other devices when this tab is opened again
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.AUTH, String(isAuthenticated));
      localStorage.setItem(STORAGE_KEYS.THEME, themeMode);
      if (!supabase) localStorage.setItem(STORAGE_KEYS.FOLDERS, JSON.stringify(folders));
      if (!supabase) localStorage.setItem(STORAGE_KEYS.FILES, JSON.stringify(files));
      if (!supabase) localStorage.setItem(STORAGE_KEYS.TODOS, JSON.stringify(todos));
    } catch {
      // Ignore storage quota errors
    }
  }, [hydrated, isAuthenticated, themeMode, folders, files, todos]);

  useEffect(() => {
    if (!hydrated || supabase) return;
    localStorage.setItem(STORAGE_KEYS.TODO_LISTS, JSON.stringify(todoLists));
  }, [hydrated, todoLists]);

  const addTodoList = useCallback((name: string) => {
    setTodoLists((prev) => [...prev, name]);
    if (supabase) run(supabase.from('todo_lists').insert({ name }), 'Could not create list');
  }, []);

  // Tasks in a deleted list move to Today
  const deleteTodoList = useCallback((name: string) => {
    setTodoLists((prev) => prev.filter((l) => l !== name));
    setTodos((prev) => prev.map((t) => (t.list === name ? { ...t, list: 'Today' } : t)));
    if (supabase) {
      run(supabase.from('todos').update({ list_name: 'Today' }).eq('list_name', name), 'Could not move tasks');
      run(supabase.from('todo_lists').delete().eq('name', name), 'Could not delete list');
    }
  }, []);

  const login = useCallback((pin: string) => {
    if (ALLOWED_PINS.includes(pin)) {
      setIsAuthenticated(true);
      return true;
    }
    return false;
  }, []);

  const logout = useCallback(() => {
    setIsAuthenticated(false);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeMode((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const addFolder = useCallback((folder: Omit<FolderItem, 'id' | 'createdAt'>) => {
    const newFolder: FolderItem = {
      ...folder,
      id: `folder-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setFolders((prev) => [newFolder, ...prev]);
    if (supabase) {
      supabase
        .from('folders')
        .insert({
          id: newFolder.id,
          name: newFolder.name,
          subject: newFolder.subject,
          description: newFolder.description,
          color: newFolder.color,
          created_at: newFolder.createdAt,
        })
        .then(({ error }) => {
          if (error) report('Could not save folder', error.message);
        });
    }
  }, []);

  const deleteFolder = useCallback((id: string) => {
    removeStored(files.filter((f) => f.folderId === id));
    setFolders((prev) => prev.filter((f) => f.id !== id));
    setFiles((prev) => prev.filter((file) => file.folderId !== id));
    if (supabase) {
      supabase
        .from('folders')
        .delete()
        .eq('id', id)
        .then(({ error }) => {
          if (error) console.error('[Supabase] Failed to delete folder:', error.message);
        });
    }
  }, [files]);

  const addFile = useCallback(
    (file: Omit<FileItem, 'id' | 'updatedAt'>) => {
      const newFile: FileItem = {
        ...file,
        id: `file-${Date.now()}`,
        updatedAt: new Date().toISOString(),
      };
      setFiles((prev) => [newFile, ...prev]);
      if (supabase) {
        const parentFolder = folders.find((f) => f.id === newFile.folderId);
        const saveFile = async () => {
          if (parentFolder) {
            const { error: folderErr } = await supabase!.from('folders').upsert({
              id: parentFolder.id,
              name: parentFolder.name,
              subject: parentFolder.subject,
              description: parentFolder.description,
              color: parentFolder.color,
              created_at: parentFolder.createdAt,
            });
            if (folderErr) {
              console.error('[Supabase] Failed to sync parent folder:', folderErr.message);
            }
          }
          const { error } = await supabase!.from('files').insert({
            id: newFile.id,
            folder_id: newFile.folderId,
            name: newFile.name,
            type: newFile.type,
            size: newFile.size,
            updated_at: newFile.updatedAt,
            data_url: newFile.dataUrl ?? null,
            slides: newFile.slides ?? null,
            notes: newFile.notes,
          });
          if (error) report('Could not save file', error.message);
        };
        void saveFile();
      }
    },
    [folders]
  );

  const deleteFile = useCallback((id: string) => {
    removeStored(files.filter((f) => f.id === id));
    setFiles((prev) => prev.filter((f) => f.id !== id));
    if (supabase) {
      supabase
        .from('files')
        .delete()
        .eq('id', id)
        .then(({ error }) => {
          if (error) console.error('[Supabase] Failed to delete file:', error.message);
        });
    }
  }, [files]);

  const updateFileNotes = useCallback((fileId: string, notes: string) => {
    const updatedAt = new Date().toISOString();
    setFiles((prev) =>
      prev.map((f) =>
        f.id === fileId ? { ...f, notes, updatedAt } : f
      )
    );
    if (supabase) {
      supabase
        .from('files')
        .update({ notes, updated_at: updatedAt })
        .eq('id', fileId)
        .then(({ error }) => {
          if (error) console.error('[Supabase] Failed to update file notes:', error.message);
        });
    }
  }, []);

  const addTodo = useCallback((title: string, reminderAt?: string, list = 'Today') => {
    const newTodo: TodoItem = {
      id: `todo-${Date.now()}`,
      title,
      list,
      completed: false,
      createdAt: new Date().toISOString(),
      reminderAt,
      reminderTriggered: false,
    };
    setTodos((prev) => [newTodo, ...prev]);
    if (supabase) {
      run(supabase.from('todos').insert({
        id: newTodo.id,
        title: newTodo.title,
        list_name: list,
        completed: newTodo.completed,
        created_at: newTodo.createdAt,
        reminder_at: newTodo.reminderAt ?? null,
        reminder_triggered: false,
      }), 'Could not save to-do');
    }
  }, []);

  const toggleTodo = useCallback(
    (id: string) => {
      const todo = todos.find((t) => t.id === id);
      if (!todo) return;
      const completed = !todo.completed;
      setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, completed } : t)));
      if (supabase) {
        run(supabase.from('todos').update({ completed }).eq('id', id), 'Could not update to-do');
      }
    },
    [todos]
  );

  const deleteTodo = useCallback((id: string) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
    if (supabase) {
      run(supabase.from('todos').delete().eq('id', id), 'Could not delete to-do');
    }
  }, []);

  const updateTodoReminder = useCallback((id: string, reminderAt?: string) => {
    setTodos((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, reminderAt, reminderTriggered: false } : t
      )
    );
    if (supabase) {
      run(
        supabase
          .from('todos')
          .update({ reminder_at: reminderAt ?? null, reminder_triggered: false })
          .eq('id', id),
        'Could not save reminder'
      );
    }
  }, []);

  const markReminderTriggered = useCallback((id: string) => {
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, reminderTriggered: true } : t))
    );
    if (supabase) {
      run(supabase.from('todos').update({ reminder_triggered: true }).eq('id', id), 'Could not update reminder');
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        isAuthenticated,
        themeMode,
        folders,
        files,
        todos,
        hydrated,
        login,
        logout,
        toggleTheme,
        addFolder,
        deleteFolder,
        addFile,
        deleteFile,
        updateFileNotes,
        addTodo,
        todoLists,
        addTodoList,
        deleteTodoList,
        toggleTodo,
        deleteTodo,
        updateTodoReminder,
        markReminderTriggered,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return ctx;
}
