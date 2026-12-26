'use client';

import React, { useState } from 'react';
import {
  Card,
  Input,
  Button,
  Checkbox,
  Typography,
  Space,
  DatePicker,
  Tag,
  Divider,
  Empty,
  Tooltip,
  Badge,
  Popconfirm,
} from 'antd';
import {
  PlusOutlined,
  DeleteOutlined,
  BellOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { useApp } from '@/context/AppContext';

const { Title, Text } = Typography;

export function TodoPanel() {
  const {
    todos,
    addTodo,
    toggleTodo,
    deleteTodo,
    updateTodoReminder,
    todoLists,
    addTodoList,
    deleteTodoList,
  } = useApp();
  const [activeList, setActiveList] = useState('Today');
  const [newList, setNewList] = useState('');
  const [title, setTitle] = useState('');
  const [reminderDate, setReminderDate] = useState<Dayjs | null>(null);

  const lists = ['Today', 'This Week', ...todoLists];
  // Fall back if the open list was deleted, possibly on another device
  const current = lists.includes(activeList) ? activeList : 'Today';
  const listTodos = todos.filter((t) => (t.list || 'Today') === current);
  const pendingTodos = listTodos.filter((t) => !t.completed);
  const completedTodos = listTodos.filter((t) => t.completed);

  const handleAddList = () => {
    const name = newList.trim();
    if (!name) return;
    const existing = lists.find((l) => l.toLowerCase() === name.toLowerCase());
    if (!existing) addTodoList(name);
    setActiveList(existing ?? name);
    setNewList('');
  };

  const handleAdd = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    addTodo(trimmed, reminderDate ? reminderDate.toISOString() : undefined, current);
    setTitle('');
    setReminderDate(null);
  };

  return (
    <Card
      title={
        <Space>
          <span>To-Do & Reminders</span>
          <Badge count={todos.filter((t) => !t.completed).length} color="#1967d2" />
        </Space>
      }
      style={{ height: '100%' }}
    >
      <Space orientation="vertical" size={12} style={{ width: '100%' }}>
        <Space wrap size={6}>
          {lists.map((list) => (
            <Button
              key={list}
              size="small"
              type={list === current ? 'primary' : 'default'}
              onClick={() => setActiveList(list)}
            >
              {list} ({todos.filter((t) => !t.completed && (t.list || 'Today') === list).length})
            </Button>
          ))}
        </Space>

        <Space.Compact style={{ width: '100%' }}>
          <Input
            size="small"
            placeholder="New list name"
            maxLength={30}
            value={newList}
            onChange={(e) => setNewList(e.target.value)}
            onPressEnter={handleAddList}
          />
          <Button size="small" onClick={handleAddList}>
            Add list
          </Button>
        </Space.Compact>

        {todoLists.includes(current) && (
          <Popconfirm
            title={`Delete "${current}"?`}
            description="Its tasks will move to Today."
            onConfirm={() => deleteTodoList(current)}
          >
            <Button type="link" size="small" danger style={{ padding: 0 }}>
              Delete this list
            </Button>
          </Popconfirm>
        )}

        <Space.Compact style={{ width: '100%' }}>
          <Input
            placeholder="Add a new task..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onPressEnter={handleAdd}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            Add
          </Button>
        </Space.Compact>

        <DatePicker
          showTime
          value={reminderDate}
          onChange={(val) => setReminderDate(val)}
          placeholder="Optional reminder date & time"
          style={{ width: '100%' }}
          size="small"
        />

        <Divider style={{ margin: '8px 0' }} />

        <div>
          <Title level={5} style={{ marginTop: 0, marginBottom: 8 }}>
            Pending ({pendingTodos.length})
          </Title>
          {pendingTodos.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="All caught up!" />
          ) : (
            <Space orientation="vertical" size={8} style={{ width: '100%' }}>
              {pendingTodos.map((todo) => {
                const isOverdue =
                  todo.reminderAt && dayjs(todo.reminderAt).isBefore(dayjs());
                return (
                  <div
                    key={todo.id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(128,128,128,0.2)',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Checkbox
                        checked={todo.completed}
                        onChange={() => toggleTodo(todo.id)}
                      >
                        <Text>{todo.title}</Text>
                      </Checkbox>
                      {todo.reminderAt && (
                        <div style={{ marginTop: 4, paddingLeft: 24 }}>
                          <Tag
                            icon={<BellOutlined />}
                            color={isOverdue ? 'error' : 'processing'}
                            closable
                            onClose={() => updateTodoReminder(todo.id, undefined)}
                          >
                            {dayjs(todo.reminderAt).format('MMM D, h:mm A')}
                          </Tag>
                        </div>
                      )}
                    </div>
                    <Tooltip title="Delete task">
                      <Button
                        type="text"
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => deleteTodo(todo.id)}
                      />
                    </Tooltip>
                  </div>
                );
              })}
            </Space>
          )}
        </div>

        {completedTodos.length > 0 && (
          <>
            <Divider style={{ margin: '8px 0' }} />
            <div>
              <Title level={5} type="secondary" style={{ marginTop: 0, marginBottom: 8 }}>
                <CheckCircleOutlined style={{ marginRight: 6 }} />
                Completed ({completedTodos.length})
              </Title>
              <Space orientation="vertical" size={6} style={{ width: '100%' }}>
                {completedTodos.map((todo) => (
                  <div
                    key={todo.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '6px 10px',
                      borderRadius: 8,
                      opacity: 0.75,
                    }}
                  >
                    <Checkbox
                      checked={todo.completed}
                      onChange={() => toggleTodo(todo.id)}
                    >
                      <Text delete type="secondary">
                        {todo.title}
                      </Text>
                    </Checkbox>
                    <Button
                      type="text"
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => deleteTodo(todo.id)}
                    />
                  </div>
                ))}
              </Space>
            </div>
          </>
        )}
      </Space>
    </Card>
  );
}
