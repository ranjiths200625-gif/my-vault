create table if not exists public.todo_lists (
  name text primary key,
  created_at timestamptz not null default now()
);
alter table public.todos add column if not exists list_name text not null default 'Today';
alter table public.todo_lists disable row level security;
grant select, insert, update, delete on public.todo_lists to anon, authenticated;
