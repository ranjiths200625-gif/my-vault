'use client';

import React, { useState, useEffect } from 'react';
import {
  Layout,
  Typography,
  Space,
  Switch,
  Button,
  Input,
  Row,
  Col,
  Badge,
  Tooltip,
  Drawer,
  Grid,
  App as AntdApp,
} from 'antd';
import {
  LogoutOutlined,
  MoonOutlined,
  SunOutlined,
  SearchOutlined,
  BellOutlined,
  FolderOutlined,
  CheckSquareOutlined,
} from '@ant-design/icons';
import { useApp } from '@/context/AppContext';
import { FileItem } from '@/types';
import { FolderGrid } from './FolderGrid';
import { FileGrid } from './FileGrid';
import { TodoPanel } from './TodoPanel';
import { FilePreviewModal } from './FilePreviewModal';
import { PresentationModal } from './PresentationModal';

const { Header, Content } = Layout;
const { Title } = Typography;

export function Dashboard() {
  const {
    themeMode,
    toggleTheme,
    logout,
    folders,
    files,
    todos,
    markReminderTriggered,
  } = useApp();
  const { notification } = AntdApp.useApp();

  // Side panel on wide screens, a button and drawer on smaller ones
  const screens = Grid.useBreakpoint();
  const wide = !!screens.xl;
  const phone = !screens.md;
  const [todoOpen, setTodoOpen] = useState(false);

  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [presentFile, setPresentFile] = useState<FileItem | null>(null);

  // Check for due reminders every 15 seconds
  useEffect(() => {
    const checkReminders = () => {
      const now = Date.now();
      todos.forEach((todo) => {
        if (
          !todo.completed &&
          todo.reminderAt &&
          !todo.reminderTriggered &&
          new Date(todo.reminderAt).getTime() <= now
        ) {
          notification.info({
            title: 'Task Reminder',
            description: todo.title,
            icon: <BellOutlined style={{ color: '#1967d2' }} />,
            placement: 'topRight',
            duration: 6,
          });
          markReminderTriggered(todo.id);
        }
      });
    };

    checkReminders();
    const interval = setInterval(checkReminders, 15000);
    return () => clearInterval(interval);
  }, [todos, notification, markReminderTriggered]);

  const activeFolder = folders.find((f) => f.id === selectedFolderId) || null;

  const filteredFolders = folders.filter(
    (f) =>
      f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      files.some(
        (file) =>
          file.folderId === f.id &&
          file.name.toLowerCase().includes(searchQuery.toLowerCase())
      )
  );

  const folderFiles = activeFolder
    ? files.filter(
        (f) =>
          f.folderId === activeFolder.id &&
          f.name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  const pendingRemindersCount = todos.filter(
    (t) => !t.completed && t.reminderAt
  ).length;

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          height: 'auto',
          minHeight: 64,
          lineHeight: 'normal',
          padding: phone ? '10px 12px' : '0 20px',
          background: themeMode === 'dark' ? '#141414' : '#ffffff',
          borderBottom: '1px solid rgba(128,128,128,0.18)',
          position: 'sticky',
          top: 0,
          zIndex: 10,
          gap: 12,
        }}
      >
        <Space
          align="center"
          style={{ cursor: 'pointer' }}
          onClick={() => setSelectedFolderId(null)}
        >
          <FolderOutlined style={{ fontSize: 22, color: '#cf850eff' }} />
          <Title level={4} style={{ margin: 0, color: '#c7bf28ff' }}>
           𝑹𝑹 𝑽𝑨𝑼𝑳𝑻
          </Title>
        </Space>

        <Input
          prefix={<SearchOutlined />}
          placeholder="Search folders or files..."
          allowClear
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={
            phone
              ? { order: 3, flexBasis: '100%' } // search gets its own row
              : { maxWidth: 320, flex: 1 }
          }
        />

        <Space size={phone ? 8 : 14}>
          {wide ? (
            <Tooltip title={`${pendingRemindersCount} pending reminder(s)`}>
              <Badge count={pendingRemindersCount} size="small">
                <BellOutlined style={{ fontSize: 18 }} />
              </Badge>
            </Tooltip>
          ) : (
            <Badge count={todos.filter((t) => !t.completed).length} size="small">
              <Button icon={<CheckSquareOutlined />} onClick={() => setTodoOpen(true)}>
                To-Do
              </Button>
            </Badge>
          )}

          <Space size={6}>
            {themeMode === 'dark' ? <MoonOutlined /> : <SunOutlined />}
            <Switch
              checked={themeMode === 'dark'}
              onChange={toggleTheme}
              size="small"
              aria-label="Toggle dark mode"
            />
          </Space>

          <Button icon={<LogoutOutlined />} onClick={logout} aria-label="Lock">
            {phone ? null : 'Lock'}
          </Button>
        </Space>
      </Header>

      <Content style={{ padding: phone ? '16px 12px' : '24px 20px', maxWidth: 1440, width: '100%', margin: '0 auto' }}>
        <Row gutter={[20, 20]}>
          <Col xs={24} xl={17}>
            {activeFolder ? (
              <FileGrid
                folder={activeFolder}
                files={folderFiles}
                onBack={() => setSelectedFolderId(null)}
                onPreview={(file) => setPreviewFile(file)}
                onPresent={(file) => setPresentFile(file)}
              />
            ) : (
              <FolderGrid
                folders={filteredFolders}
                files={files}
                onSelectFolder={(id) => {
                  const q = searchQuery.toLowerCase();
                  if (!files.some((f) => f.folderId === id && f.name.toLowerCase().includes(q))) {
                    setSearchQuery('');
                  }
                  setSelectedFolderId(id);
                }}
              />
            )}
          </Col>

          {wide && (
            <Col xl={7}>
              <TodoPanel />
            </Col>
          )}
        </Row>
      </Content>

      {!wide && (
        <Drawer
          title="My Tasks"
          open={todoOpen}
          onClose={() => setTodoOpen(false)}
          size={phone ? '100%' : 420}
          styles={{ body: { padding: 12 } }}
        >
          <TodoPanel />
        </Drawer>
      )}

      <FilePreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onPresent={(file) => setPresentFile(file)}
      />

      <PresentationModal
        file={presentFile}
        onClose={() => setPresentFile(null)}
      />
    </Layout>
  );
}
