'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { createClient } from '@supabase/supabase-js';
import { format } from 'date-fns';
import {
  Search,
  MessageCircle,
  Send,
  Paperclip,
  X,
  MoreVertical,
  User,
  Clock,
  Check,
  CheckCheck,
  Filter,
  Archive,
  RefreshCw,
  AlertCircle,
  Trash2,
  Star,
  StarOff,
  Download,
  File,
  Image as ImageIcon,
  Video,
  FileText,
  Mic,
  MicOff,
  Phone,
  Video as VideoIcon,
  Settings,
  UserPlus,
  UserMinus,
  Shield,
  Crown,
  Bell,
  BellOff,
  Volume2,
  VolumeX,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Pin,
  PinOff,
  Hash,
  AtSign,
  Smile,
  Plus,
  Minus,
  Maximize2,
  Minimize2
} from 'lucide-react';

// Debug logging for environment variables
console.log('Supabase URL:', process.env.NEXT_PUBLIC_SUPABASE_URL ? 'Set' : 'Not set');
console.log('Supabase Service Key:', process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY ? 'Set' : 'Not set');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseServiceKey = process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase environment variables');
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

interface ChatUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  account_number: string;
  profile_picture: string | null;
  // Removed: last_seen and is_online as they don't exist in the database
}

interface Conversation {
  id: string;
  user_id: string;
  admin_id: string | null;
  status: 'active' | 'resolved' | 'archived';
  subject: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  last_message_at: string;
  unread_count: number;
  user: ChatUser;
  last_message: string;
}

interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  message: string;
  message_type: 'text' | 'file' | 'system';
  file_url: string | null;
  file_name: string | null;
  file_size: number | null;
  read: boolean;
  read_at: string | null;
  created_at: string;
  sender: {
    first_name: string;
    last_name: string;
    profile_picture: string | null;
    is_admin?: boolean;
  };
}

interface TypingIndicator {
  user_id: string;
  is_typing: boolean;
  user_name: string;
}
interface TypingRow {
  conversation_id: string;
  user_id: string;
  is_typing: boolean;
  created_at: string;
}


export default function AdminChatPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'active' | 'resolved'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'urgent' | 'high' | 'normal' | 'low'>('all');
  const [isTyping, setIsTyping] = useState(false);
  const [typingIndicators, setTypingIndicators] = useState<TypingIndicator[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [pinnedConversations, setPinnedConversations] = useState<Set<string>>(new Set());
  const [notifications, setNotifications] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesSetRef = useRef<Set<string>>(new Set());
  const ADMIN_ID = '00000000-0000-0000-0000-000000000000';

  // Fetch conversations with better error handling
  const fetchConversations = useCallback(async () => {
    try {
      setError(null);
      console.log('Starting to fetch conversations...');
      
      const { data, error: supabaseError } = await supabase
        .from('chat_conversations')
        .select(`
          *,
          user:profiles!chat_conversations_user_id_fkey (
            id, email, first_name, last_name, account_number, profile_picture
          )
        `)
        .order('last_message_at', { ascending: false });

      if (supabaseError) {
        console.error('Supabase error:', supabaseError);
        setError(`Database error: ${supabaseError.message}`);
        throw new Error(`Database error: ${supabaseError.message}`);
      }

      console.log('Fetched conversations data:', data?.length || 0, 'conversations');

      if (!data || data.length === 0) {
        setConversations([]);
        setIsLoading(false);
        return;
      }

      // Get unread counts for each conversation
      const conversationsWithUnread = await Promise.all(
        data.map(async (conv) => {
          try {
            const { count, error: countError } = await supabase
              .from('chat_messages')
              .select('*', { count: 'exact', head: true })
              .eq('conversation_id', conv.id)
              .eq('read', false)
              .neq('sender_id', ADMIN_ID);

            if (countError) {
              console.error(`Count error for conversation ${conv.id}:`, countError);
              return {
                ...conv,
                unread_count: 0,
                last_message: 'No messages yet'
              };
            }

            // Get last message
            const { data: lastMessage, error: lastMessageError } = await supabase
              .from('chat_messages')
              .select('message')
              .eq('conversation_id', conv.id)
              .order('created_at', { ascending: false })
              .limit(1)
              .single();

            if (lastMessageError) {
              // If no messages found, that's okay
              if (lastMessageError.code === 'PGRST116') {
                return {
                  ...conv,
                  unread_count: count || 0,
                  last_message: 'No messages yet'
                };
              }
              console.error(`Last message error for conversation ${conv.id}:`, lastMessageError);
            }

            return {
              ...conv,
              unread_count: count || 0,
              last_message: lastMessage?.message || 'No messages yet'
            };
          } catch (error) {
            console.error(`Error processing conversation ${conv.id}:`, error);
            return {
              ...conv,
              unread_count: 0,
              last_message: 'No messages yet'
            };
          }
        })
      );

      console.log('Processed conversations:', conversationsWithUnread.length);
      setConversations(conversationsWithUnread);
    } catch (error) {
      console.error('Error fetching conversations:', error);
      if (error instanceof Error) {
        setError(error.message);
      } else {
        setError('Unknown error occurred');
      }
    } finally {
      setIsLoading(false);
    }
  }, [ADMIN_ID]);

  // Fetch messages for selected conversation
  const fetchMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) return;

    try {
      console.log('Fetching messages for conversation:', conversationId);
      
      // Clear the message ID set for this conversation
      messagesSetRef.current.clear();
      
      const { data, error: supabaseError } = await supabase
        .from('chat_messages')
        .select(`
          *,
          sender:profiles!chat_messages_sender_id_fkey (
            first_name, last_name, profile_picture
          )
        `)
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (supabaseError) {
        console.error('Error fetching messages:', supabaseError);
        throw supabaseError;
      }
      
      // Filter out duplicates
      const uniqueMessages: Message[] = [];
      const seenIds = new Set<string>();
      
      (data || []).forEach(msg => {
        if (!seenIds.has(msg.id)) {
          seenIds.add(msg.id);
          uniqueMessages.push(msg);
        }
      });
      
      console.log('Fetched messages:', uniqueMessages.length, 'unique messages');
      setMessages(uniqueMessages);
      
      // Mark messages as read after fetching
      await markAsRead(conversationId);
    } catch (error) {
      console.error('Error in fetchMessages:', error);
    }
  }, []);

  // Mark messages as read
  const markAsRead = useCallback(async (conversationId: string) => {
    try {
      const { error: updateError } = await supabase
        .from('chat_messages')
        .update({
          read: true,
          read_at: new Date().toISOString()
        })
        .eq('conversation_id', conversationId)
        .eq('read', false)
        .neq('sender_id', ADMIN_ID);

      if (updateError) {
        console.error('Error marking as read:', updateError);
        throw updateError;
      }
      
      // Update conversation unread count in local state
      setConversations(prev => prev.map(conv =>
        conv.id === conversationId ? { ...conv, unread_count: 0 } : conv
      ));
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  }, [ADMIN_ID]);

  // Helper function to add message without duplicates
  const addMessage = useCallback((message: Message) => {
    setMessages(prev => {
      // Check if message already exists
      const exists = prev.some(m => m.id === message.id);
      if (exists) {
        console.log('Duplicate message detected, skipping:', message.id);
        return prev;
      }
      
      // Add new message
      const newMessages = [...prev, message];
      
      // Sort by created_at to maintain order
      return newMessages.sort((a, b) => 
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    });
  }, []);

  // Send message
  const sendMessage = useCallback(async () => {
    if ((!newMessage.trim() && !selectedFile) || !selectedConversation || isSending) return;

    setIsSending(true);

    try {
      let messageContent = newMessage;
      let fileUrl = null;
      let fileName = null;
      let fileSize = null;
      let messageType: 'text' | 'file' = 'text';

      // Handle file upload
      if (selectedFile) {
        setIsUploading(true);
        const fileExt = selectedFile.name.split('.').pop();
        const fileNameWithTimestamp = `${Date.now()}.${fileExt}`;
        const filePath = `chat-files/${selectedConversation.id}/${fileNameWithTimestamp}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('chat-files')
          .upload(filePath, selectedFile, {
            cacheControl: '3600',
            upsert: false
          });

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('chat-files')
          .getPublicUrl(filePath);

        fileUrl = publicUrl;
        fileName = selectedFile.name;
        fileSize = selectedFile.size;
        messageType = 'file';
        messageContent = selectedFile.name;
      }

      // Create message
      const { data: messageData, error: messageError } = await supabase
        .from('chat_messages')
        .insert([{
          conversation_id: selectedConversation.id,
          sender_id: ADMIN_ID,
          message: messageContent,
          message_type: messageType,
          file_url: fileUrl,
          file_name: fileName,
          file_size: fileSize,
          read: true
        }])
        .select()
        .single();

      if (messageError) throw messageError;

      // Add to local state
      const newMessageObj: Message = {
        ...messageData,
        sender: {
          first_name: 'Admin',
          last_name: '',
          profile_picture: null,
          is_admin: true
        }
      };
      
      addMessage(newMessageObj);

      // Clear inputs
      setNewMessage('');
      setSelectedFile(null);
      setUploadProgress(0);

      // Update conversation last message
      await supabase
        .from('chat_conversations')
        .update({ 
          last_message_at: new Date().toISOString(),
          last_message: messageContent
        })
        .eq('id', selectedConversation.id);

      // Refresh conversations list
      await fetchConversations();

    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setIsSending(false);
      setIsUploading(false);
    }
  }, [newMessage, selectedConversation, selectedFile, isSending, fetchConversations, ADMIN_ID, addMessage]);

  // Handle typing indicator
  const handleTyping = useCallback((isTyping: boolean) => {
    if (!selectedConversation) return;

    // Clear previous timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    setIsTyping(isTyping);

    // Send typing status to Supabase
    if (isTyping) {
      // Set timeout to stop typing after 3 seconds
      typingTimeoutRef.current = setTimeout(() => {
        setIsTyping(false);
      }, 3000);
    }
  }, [selectedConversation]);

  // Upload file
  const handleFileUpload = (file: File) => {
    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      alert('File size must be less than 10MB');
      return;
    }

    // Validate file type
    const allowedTypes = [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'application/pdf', 'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain', 'application/zip'
    ];

    if (!allowedTypes.includes(file.type)) {
      alert('File type not allowed');
      return;
    }

    setSelectedFile(file);
    // Simulate upload progress
    let progress = 0;
    const interval = setInterval(() => {
      progress += 10;
      setUploadProgress(progress);
      if (progress >= 100) {
        clearInterval(interval);
      }
    }, 100);
  };

  // Filter conversations
  const filteredConversations = conversations.filter(conv => {
    // Search filter
    const matchesSearch = 
      conv.user?.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      conv.user?.last_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      conv.user?.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      conv.user?.account_number?.includes(searchQuery) ||
      conv.subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      conv.last_message.toLowerCase().includes(searchQuery.toLowerCase());

    // Status filter
    const matchesStatus = 
      filter === 'all' || 
      (filter === 'unread' && conv.unread_count > 0) ||
      conv.status === filter;

    // Priority filter
    const matchesPriority = 
      priorityFilter === 'all' || 
      conv.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  // Initialize
  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Fetch messages when selected conversation changes
  useEffect(() => {
    if (selectedConversation) {
      console.log('Selected conversation changed:', selectedConversation.id);
      fetchMessages(selectedConversation.id);
    } else {
      // Clear messages when no conversation is selected
      setMessages([]);
    }
  }, [selectedConversation, fetchMessages]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Real-time subscription for new messages
  useEffect(() => {
    if (!selectedConversation) return;

    console.log('Setting up real-time subscription for conversation:', selectedConversation.id);

    const channel = supabase
      .channel(`chat:${selectedConversation.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `conversation_id=eq.${selectedConversation.id}`
        },
        (payload) => {
          console.log('New message via subscription:', payload.new.id);
          
          // Add to messages if not a duplicate
          const newMessageObj: Message = {
            ...(payload.new as Message),
            sender:
              payload.new.sender_id === ADMIN_ID
                ? {
                    first_name: 'Admin',
                    last_name: '',
                    profile_picture: null,
                    is_admin: true
                  }
                : {
                    first_name: selectedConversation.user.first_name,
                    last_name: selectedConversation.user.last_name,
                    profile_picture: selectedConversation.user.profile_picture,
                    is_admin: false
                  }
          };
          
          addMessage(newMessageObj);

          // Mark as read if from user and admin is viewing
          if (payload.new.sender_id !== ADMIN_ID) {
            markAsRead(selectedConversation.id);
            
            // Add notification
            setNotifications(prev => {
              const newNotification = `New message from ${selectedConversation.user.first_name}`;
              // Limit notifications to 5
              return [...prev.slice(-4), newNotification];
            });
          }
        }
      )
      .subscribe((status) => {
        console.log('Subscription status:', status);
      });

    return () => {
      console.log('Cleaning up subscription for conversation:', selectedConversation.id);
      supabase.removeChannel(channel);
    };
  }, [selectedConversation, markAsRead, ADMIN_ID, addMessage]);
  // Real-time subscription for typing indicators
  useEffect(() => {
  if (!selectedConversation) return;

  type TypingRow = {
    conversation_id: string;
    user_id: string;
    is_typing: boolean;
  };

  const channel = supabase
    .channel(`typing:${selectedConversation.id}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'chat_typing_indicators',
        filter: `conversation_id=eq.${selectedConversation.id}`,
      },
      (payload) => {
        const row = payload.new as TypingRow;

        if (row.user_id === ADMIN_ID) return;

        setTypingIndicators((prev) => {
          const existing = prev.find(t => t.user_id === row.user_id);

          if (existing) {
            return prev.map(t =>
              t.user_id === row.user_id
                ? { ...t, is_typing: row.is_typing }
                : t
            );
          }

          return [
            ...prev,
            {
              user_id: row.user_id,
              is_typing: row.is_typing,
              user_name: selectedConversation.user.first_name,
            },
          ];
        });
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}, [selectedConversation?.id]);


  // Format time
  const formatTime = (dateString: string) => {
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Just now';
      
      const now = new Date();
      const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

      if (diffInHours < 24) {
        return format(date, 'HH:mm');
      } else if (diffInHours < 48) {
        return 'Yesterday';
      } else {
        return format(date, 'MMM d');
      }
    } catch {
      return 'Just now';
    }
  };

  // Format file size
  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    else if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    else return (bytes / 1048576).toFixed(1) + ' MB';
  };

  // Get file icon based on type
  const getFileIcon = (fileName: string) => {
    const extension = fileName.split('.').pop()?.toLowerCase();
    
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension || '')) {
      return <ImageIcon className="w-4 h-4" />;
    } else if (['pdf'].includes(extension || '')) {
      return <FileText className="w-4 h-4" />;
    } else if (['mp4', 'avi', 'mov'].includes(extension || '')) {
      return <Video className="w-4 h-4" />;
    } else {
      return <File className="w-4 h-4" />;
    }
  };

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl/Cmd + Enter to send message
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        sendMessage();
      }
      // Esc to clear selection
      if (e.key === 'Escape') {
        setSelectedConversation(null);
      }
      // Ctrl/Cmd + K to focus search
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        const searchInput = document.querySelector('input[placeholder="Search conversations..."]');
        (searchInput as HTMLInputElement)?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sendMessage]);

  // Handle conversation click
  const handleConversationClick = async (conv: Conversation) => {
    console.log('Conversation clicked:', conv.id);
    
    // Clear any existing messages first
    setMessages([]);
    messagesSetRef.current.clear();
    
    // Set selected conversation
    setSelectedConversation(conv);
  };

  // Remove duplicate messages function
  const removeDuplicateMessages = (messages: Message[]): Message[] => {
    const seen = new Set<string>();
    return messages.filter(message => {
      if (seen.has(message.id)) {
        console.log('Filtering out duplicate message:', message.id);
        return false;
      }
      seen.add(message.id);
      return true;
    });
  };

  // Clear error
  const clearError = () => {
    setError(null);
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Error Display */}
      {error && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50">
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg shadow-lg flex items-center justify-between min-w-[300px]">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-5 h-5" />
              <span className="text-sm font-medium">{error}</span>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => fetchConversations()}
                className="text-red-700 hover:text-red-900 text-sm font-medium"
              >
                Retry
              </button>
              <button
                onClick={clearError}
                className="text-red-700 hover:text-red-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sidebar */}
      {sidebarOpen && (
        <div className="w-80 border-r border-gray-200 bg-white flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Messages</h2>
              <div className="flex items-center space-x-2">
                <button
                  onClick={fetchConversations}
                  className="p-1 hover:bg-gray-100 rounded"
                  title="Refresh"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-1 hover:bg-gray-100 rounded lg:hidden"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Search */}
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Filters */}
            <div className="flex flex-wrap gap-2 mb-4">
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value as any)}
                className="px-3 py-1 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All</option>
                <option value="unread">Unread</option>
                <option value="active">Active</option>
                <option value="resolved">Resolved</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as any)}
                className="px-3 py-1 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Priority</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="p-4 text-center">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500 mx-auto"></div>
                <p className="mt-2 text-sm text-gray-500">Loading conversations...</p>
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-4 text-center text-gray-500">
                {conversations.length === 0 ? (
                  <div>
                    <p>No conversations found</p>
                    <button
                      onClick={fetchConversations}
                      className="mt-2 px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200"
                    >
                      Retry Loading
                    </button>
                  </div>
                ) : (
                  <p>No conversations match your filters</p>
                )}
              </div>
            ) : (
              filteredConversations.map(conv => (
                <div
                  key={conv.id}
                  onClick={() => handleConversationClick(conv)}
                  className={`p-4 border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors ${
                    selectedConversation?.id === conv.id ? 'bg-blue-50 border-l-4 border-l-blue-500' : ''
                  } ${
                    conv.priority === 'urgent' ? 'bg-red-50' :
                    conv.priority === 'high' ? 'bg-orange-50' : ''
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="relative">
                        {conv.user?.profile_picture ? (
                          <img
                            src={conv.user.profile_picture}
                            alt={conv.user.first_name}
                            className="w-10 h-10 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                            <User className="w-5 h-5 text-blue-600" />
                          </div>
                        )}
                        {/* Removed online status indicator since is_online doesn't exist */}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <p className="font-medium text-gray-900 truncate">
                            {conv.user?.first_name} {conv.user?.last_name}
                          </p>
                          {conv.priority === 'urgent' && (
                            <span className="px-2 py-0.5 text-xs font-semibold bg-red-100 text-red-800 rounded-full">
                              URGENT
                            </span>
                          )}
                          {pinnedConversations.has(conv.id) && (
                            <Pin className="w-3 h-3 text-yellow-500" />
                          )}
                        </div>
                        <p className="text-sm text-gray-500 truncate">
                          {conv.last_message}
                        </p>
                        {conv.subject && (
                          <p className="text-xs text-gray-400 truncate">
                            Subject: {conv.subject}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-500">
                        {formatTime(conv.last_message_at)}
                      </p>
                      {conv.unread_count > 0 && (
                        <span className="inline-block mt-1 px-2 py-0.5 text-xs font-semibold bg-blue-500 text-white rounded-full">
                          {conv.unread_count}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Main Chat Area */}
      <div className={`flex-1 flex flex-col ${sidebarOpen ? '' : 'px-4'}`}>
        {selectedConversation ? (
          <>
            {/* Chat Header */}
            <div className="border-b border-gray-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  {!sidebarOpen && (
                    <button
                      onClick={() => setSidebarOpen(true)}
                      className="p-1 hover:bg-gray-100 rounded lg:hidden"
                    >
                      <MessageCircle className="w-5 h-5" />
                    </button>
                  )}
                  <div className="flex items-center space-x-3">
                    <div className="relative">
                      {selectedConversation.user?.profile_picture ? (
                        <img
                          src={selectedConversation.user.profile_picture}
                          alt={selectedConversation.user.first_name}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                          <User className="w-5 h-5 text-blue-600" />
                        </div>
                      )}
                      {/* Removed online status indicator since is_online doesn't exist */}
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <h2 className="text-lg font-semibold text-gray-900">
                          {selectedConversation.user.first_name} {selectedConversation.user.last_name}
                        </h2>
                        <span className={`px-2 py-0.5 text-xs font-semibold rounded-full ${
                          selectedConversation.priority === 'urgent' ? 'bg-red-100 text-red-800' :
                          selectedConversation.priority === 'high' ? 'bg-orange-100 text-orange-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {selectedConversation.priority.toUpperCase()}
                        </span>
                        <span className={`px-2 py-0.5 text-xs font-semibold rounded-full ${
                          selectedConversation.status === 'active' ? 'bg-green-100 text-green-800' :
                          selectedConversation.status === 'resolved' ? 'bg-blue-100 text-blue-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {selectedConversation.status.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500">
                        {selectedConversation.user.email} • {selectedConversation.user.account_number}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => {
                      if (pinnedConversations.has(selectedConversation.id)) {
                        setPinnedConversations(prev => {
                          const newSet = new Set(prev);
                          newSet.delete(selectedConversation.id);
                          return newSet;
                        });
                      } else {
                        setPinnedConversations(prev => new Set(prev).add(selectedConversation.id));
                      }
                    }}
                    className="p-2 hover:bg-gray-100 rounded"
                    title={pinnedConversations.has(selectedConversation.id) ? 'Unpin' : 'Pin'}
                  >
                    {pinnedConversations.has(selectedConversation.id) ? (
                      <PinOff className="w-5 h-5 text-gray-600" />
                    ) : (
                      <Pin className="w-5 h-5 text-gray-600" />
                    )}
                  </button>
                  <button
                    onClick={() => {
                      const newStatus = selectedConversation.status === 'active' ? 'resolved' : 'active';
                      supabase
                        .from('chat_conversations')
                        .update({ status: newStatus })
                        .eq('id', selectedConversation.id)
                        .then(() => {
                          fetchConversations();
                          setSelectedConversation(prev => 
                            prev ? { ...prev, status: newStatus } : null
                          );
                        });
                    }}
                    className="p-2 hover:bg-gray-100 rounded"
                    title={selectedConversation.status === 'active' ? 'Mark as Resolved' : 'Mark as Active'}
                  >
                    {selectedConversation.status === 'active' ? (
                      <Check className="w-5 h-5 text-green-600" />
                    ) : (
                      <RefreshCw className="w-5 h-5 text-blue-600" />
                    )}
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Archive this conversation?')) {
                        supabase
                          .from('chat_conversations')
                          .update({ status: 'archived' })
                          .eq('id', selectedConversation.id)
                          .then(() => {
                            fetchConversations();
                            setSelectedConversation(null);
                          });
                      }
                    }}
                    className="p-2 hover:bg-gray-100 rounded"
                    title="Archive"
                  >
                    <Archive className="w-5 h-5 text-gray-600" />
                  </button>
                  <div className="relative">
                    <button className="p-2 hover:bg-gray-100 rounded">
                      <MoreVertical className="w-5 h-5 text-gray-600" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Messages Area */}
            <div 
              ref={messagesContainerRef}
              className="flex-1 overflow-y-auto p-4 bg-gray-50"
            >
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-500">
                  <MessageCircle className="w-16 h-16 mb-4 text-gray-300" />
                  <p className="text-lg mb-2">No messages yet</p>
                  <p className="text-sm">Start the conversation by sending a message!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Remove duplicates before rendering */}
                  {removeDuplicateMessages(messages).map((msg) => (
                    <div
                      key={`${msg.id}-${msg.created_at}`}
                      className={`flex ${msg.sender_id === ADMIN_ID ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`max-w-[70%] rounded-2xl px-4 py-2 ${
                        msg.sender_id === ADMIN_ID
                          ? 'bg-blue-500 text-white rounded-br-none'
                          : 'bg-white border border-gray-200 text-gray-900 rounded-bl-none'
                      }`}>
                        <div className="flex items-center space-x-2 mb-1">
                          {msg.sender_id !== ADMIN_ID && (
                            <div className="flex items-center space-x-1">
                              <span className="text-xs font-medium">
                                {msg.sender.first_name}
                              </span>
                              {msg.sender.is_admin && (
                                <Crown className="w-3 h-3 text-yellow-500" />
                              )}
                            </div>
                          )}
                        </div>
                        
                        {msg.message_type === 'file' ? (
                          <div className="flex items-center space-x-2 p-2 bg-black/10 rounded-lg">
                            {getFileIcon(msg.file_name || '')}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">
                                {msg.file_name}
                              </p>
                              <p className="text-xs opacity-75">
                                {formatFileSize(msg.file_size || 0)}
                              </p>
                            </div>
                            <a
                              href={msg.file_url || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1 hover:bg-black/20 rounded"
                              title="Download"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          </div>
                        ) : (
                          <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                        )}
                        
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-xs opacity-75">
                            {formatTime(msg.created_at)}
                          </span>
                          <div className="flex items-center space-x-1">
                            {msg.sender_id === ADMIN_ID && (
                              <>
                                {msg.read ? (
                                  <CheckCheck className="w-3 h-3" />
                                ) : (
                                  <Check className="w-3 h-3" />
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {/* Typing indicator */}
                  {typingIndicators.some(t => t.is_typing) && (
                    <div className="flex justify-start">
                      <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-none px-4 py-3">
                        <div className="flex space-x-1">
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          {typingIndicators.find(t => t.is_typing)?.user_name} is typing...
                        </p>
                      </div>
                    </div>
                  )}
                  
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Input Area */}
            <div className="border-t border-gray-200 bg-white p-4">
              {/* File Upload Preview */}
              {selectedFile && (
                <div className="mb-3 p-3 bg-blue-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      {getFileIcon(selectedFile.name)}
                      <div>
                        <p className="text-sm font-medium">{selectedFile.name}</p>
                        <p className="text-xs text-gray-500">
                          {formatFileSize(selectedFile.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedFile(null);
                        setUploadProgress(0);
                      }}
                      className="p-1 hover:bg-blue-100 rounded"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {isUploading && (
                    <div className="mt-2">
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-600 h-2 rounded-full transition-all"
                          style={{ width: `${uploadProgress}%` }}
                        ></div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center space-x-3">
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0]) {
                      handleFileUpload(e.target.files[0]);
                    }
                  }}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 hover:bg-gray-100 rounded-lg"
                  title="Attach file"
                >
                  <Paperclip className="w-5 h-5 text-gray-600" />
                </button>
                
                <div className="flex-1 relative">
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => {
                      setNewMessage(e.target.value);
                      handleTyping(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                    placeholder="Type your message..."
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                
                <button
                  onClick={sendMessage}
                  disabled={isSending || (!newMessage.trim() && !selectedFile)}
                  className="px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isSending ? (
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                  ) : (
                    <Send className="w-5 h-5" />
                  )}
                </button>
              </div>
              
              <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
                <div>
                  Press <kbd className="px-1 py-0.5 bg-gray-100 rounded border">Ctrl/Cmd + Enter</kbd> to send
                </div>
                <div>
                  <kbd className="px-1 py-0.5 bg-gray-100 rounded border">Esc</kbd> to clear
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            <div className="w-24 h-24 bg-blue-100 rounded-full flex items-center justify-center mb-6">
              <MessageCircle className="w-12 h-12 text-blue-600" />
            </div>
            <h3 className="text-2xl font-semibold text-gray-900 mb-2">
              Admin Chat Support
            </h3>
            <p className="text-gray-600 text-center max-w-md mb-8">
              Select a conversation from the sidebar to start chatting with users.
              Manage customer support inquiries in real-time.
            </p>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-4 bg-white rounded-lg border">
                <div className="text-2xl font-bold text-blue-600 mb-1">{conversations.filter(c => c.status === 'active').length}</div>
                <div className="text-sm text-gray-600">Active</div>
              </div>
              <div className="p-4 bg-white rounded-lg border">
                <div className="text-2xl font-bold text-green-600 mb-1">{conversations.filter(c => c.unread_count > 0).length}</div>
                <div className="text-sm text-gray-600">Unread</div>
              </div>
              <div className="p-4 bg-white rounded-lg border">
                <div className="text-2xl font-bold text-orange-600 mb-1">{conversations.filter(c => c.priority === 'urgent').length}</div>
                <div className="text-sm text-gray-600">Urgent</div>
              </div>
            </div>
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="mt-8 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center"
              >
                <MessageCircle className="w-4 h-4 mr-2" />
                Show Conversations
              </button>
            )}
          </div>
        )}
      </div>

      {/* Notifications */}
      {notifications.length > 0 && (
        <div className="fixed bottom-4 right-4 space-y-2 z-50">
          {notifications.map((notification, index) => (
            <div
              key={index}
              className="bg-blue-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center justify-between min-w-[300px] animate-slide-in"
            >
              <div className="flex items-center space-x-3">
                <Bell className="w-5 h-5" />
                <p className="text-sm">{notification}</p>
              </div>
              <button
                onClick={() => {
                  setNotifications(prev => prev.filter((_, i) => i !== index));
                }}
                className="p-1 hover:bg-blue-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}