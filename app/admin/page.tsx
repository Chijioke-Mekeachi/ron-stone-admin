'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  User as UserIcon,
  CreditCard,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Users,
  Shield,
  Eye,
  Edit,
  Trash2,
  Save,
  X,
  Filter,
  Search,
  Download,
  RefreshCw,
  CheckCircle,
  XCircle,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Key,
  Lock,
  Check,
  X as XIcon,
  UserCheck,
  UserX,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';

// Initialize Supabase client with service role for admin access
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

interface UserProfile {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  account_number: string;
  balance: number;
  currency: string;
  phone: string;
  profile_picture: string | null;
  created_at: string;
  updated_at: string;
  address: any;
  employment: any;
  identification: any;
  transaction_pin: string;
  is_active: boolean; // Added this field
}

interface Transaction {
  id: string;
  user_id: string;
  date: string;
  type: 'credit' | 'debit';
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed';
  description: string;
  recipient_name: string | null;
  recipient_account: string | null;
  bank_name: string | null;
  created_at: string;
}

interface Card {
  id: string;
  user_id: string;
  type: 'Virtual' | 'Physical';
  last_four: string;
  expires: string;
  status: 'active' | 'frozen';
  created_at: string;
}

interface SavingsGoal {
  id: string;
  user_id: string;
  name: string;
  current_amount: number;
  target_amount: number;
  interest_rate: number;
  created_at: string;
}

interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  created_at: string;
}

type TabType = 'users' | 'transactions' | 'cards' | 'savings' | 'notifications';

type DataType = UserProfile | Transaction | Card | SavingsGoal | Notification;

type TableName = 'profiles' | 'transactions' | 'cards' | 'savings_goals' | 'notifications';

type TabConfig = {
  key: TabType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[];

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<TabType>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<DataType>>({});
  
  // Data states
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  
  // Stats
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    suspendedUsers: 0,
    totalBalance: 0,
    totalTransactions: 0,
    pendingTransactions: 0,
    activeCards: 0,
    frozenCards: 0,
  });

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Fetch all data
  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    setIsLoading(true);
    try {
      // Fetch users
      const { data: usersData } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      // Fetch transactions
      const { data: transactionsData } = await supabase
        .from('transactions')
        .select('*')
        .order('created_at', { ascending: false });

      // Fetch cards
      const { data: cardsData } = await supabase
        .from('cards')
        .select('*')
        .order('created_at', { ascending: false });

      // Fetch savings goals
      const { data: savingsData } = await supabase
        .from('savings_goals')
        .select('*')
        .order('created_at', { ascending: false });

      // Fetch notifications
      const { data: notificationsData } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false });

      if (usersData) {
        setUsers(usersData as UserProfile[]);
        
        // Calculate user stats
        const activeUsers = usersData.filter((user: UserProfile) => user.is_active).length;
        const suspendedUsers = usersData.filter((user: UserProfile) => !user.is_active).length;
        const totalBalance = usersData.reduce((sum: number, user: UserProfile) => sum + (user.balance || 0), 0);
        
        const activeCards = cardsData?.filter((card: Card) => card.status === 'active').length || 0;
        const frozenCards = cardsData?.filter((card: Card) => card.status === 'frozen').length || 0;
        const pendingTransactions = transactionsData?.filter((t: Transaction) => t.status === 'pending').length || 0;

        setStats({
          totalUsers: usersData.length,
          activeUsers,
          suspendedUsers,
          totalBalance,
          totalTransactions: transactionsData?.length || 0,
          pendingTransactions,
          activeCards,
          frozenCards,
        });
      }
      
      if (transactionsData) setTransactions(transactionsData as Transaction[]);
      if (cardsData) setCards(cardsData as Card[]);
      if (savingsData) setSavingsGoals(savingsData as SavingsGoal[]);
      if (notificationsData) setNotifications(notificationsData as Notification[]);

    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (item: DataType) => {
    setEditingId(item.id);
    setEditForm({ ...item });
  };

  const handleSave = async () => {
    if (!editingId) return;

    try {
      let tableName: TableName = 'profiles';
      const updateData = { ...editForm };

      switch (activeTab) {
        case 'users':
          tableName = 'profiles';
          break;
        case 'transactions':
          tableName = 'transactions';
          break;
        case 'cards':
          tableName = 'cards';
          break;
        case 'savings':
          tableName = 'savings_goals';
          break;
        case 'notifications':
          tableName = 'notifications';
          break;
      }

      const { error } = await supabase
        .from(tableName)
        .update(updateData)
        .eq('id', editingId);

      if (error) throw error;

      // Refresh data
      await fetchAllData();
      setEditingId(null);
      setEditForm({});
    } catch (error) {
      console.error('Error updating data:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this item?')) return;

    try {
      let tableName: TableName = 'profiles';

      switch (activeTab) {
        case 'users':
          tableName = 'profiles';
          break;
        case 'transactions':
          tableName = 'transactions';
          break;
        case 'cards':
          tableName = 'cards';
          break;
        case 'savings':
          tableName = 'savings_goals';
          break;
        case 'notifications':
          tableName = 'notifications';
          break;
      }

      const { error } = await supabase
        .from(tableName)
        .delete()
        .eq('id', id);

      if (error) throw error;

      // Refresh data
      await fetchAllData();
    } catch (error) {
      console.error('Error deleting data:', error);
    }
  };

  const handleBalanceUpdate = async (userId: string, amount: number) => {
    try {
      const user = users.find(u => u.id === userId);
      if (!user) return;

      const newBalance = user.balance + amount;

      const { error } = await supabase
        .from('profiles')
        .update({ balance: newBalance })
        .eq('id', userId);

      if (error) throw error;

      // Create transaction record
      await supabase.from('transactions').insert({
        user_id: userId,
        date: new Date().toISOString().split('T')[0],
        type: amount > 0 ? 'credit' : 'debit',
        amount: Math.abs(amount),
        currency: user.currency,
        status: 'completed',
        description: `Admin ${amount > 0 ? 'credit' : 'debit'} adjustment`,
        recipient_name: 'System Admin',
        bank_name: 'Admin Adjustment'
      });

      await fetchAllData();
    } catch (error) {
      console.error('Error updating balance:', error);
    }
  };

  const handleCardStatusToggle = async (cardId: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'active' ? 'frozen' : 'active';
      
      const { error } = await supabase
        .from('cards')
        .update({ status: newStatus })
        .eq('id', cardId);

      if (error) throw error;

      await fetchAllData();
    } catch (error) {
      console.error('Error updating card status:', error);
    }
  };

  const handleTransactionStatusUpdate = async (transactionId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('transactions')
        .update({ status: newStatus as 'pending' | 'completed' | 'failed' })
        .eq('id', transactionId);

      if (error) throw error;

      await fetchAllData();
    } catch (error) {
      console.error('Error updating transaction status:', error);
    }
  };

  const handleUserStatusToggle = async (userId: string, currentStatus: boolean) => {
    try {
      const newStatus = !currentStatus;
      const statusText = newStatus ? 'activated' : 'suspended';
      
      if (!confirm(`Are you sure you want to ${statusText} this user?`)) return;
      
      const { error } = await supabase
        .from('profiles')
        .update({ is_active: newStatus, updated_at: new Date().toISOString() })
        .eq('id', userId);

      if (error) throw error;

      // Send notification to user
      await supabase.from('notifications').insert({
        user_id: userId,
        title: `Account ${statusText.charAt(0).toUpperCase() + statusText.slice(1)}`,
        message: `Your account has been ${statusText} by the administrator. ${!newStatus ? 'Please contact support for more information.' : ''}`,
        type: 'account',
        read: false
      });

      await fetchAllData();
    } catch (error) {
      console.error('Error updating user status:', error);
    }
  };

  const getFilteredData = (): DataType[] => {
    let data: DataType[] = [];
    
    switch (activeTab) {
      case 'users':
        data = users.filter(user => 
          user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
          user.first_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          user.last_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          user.account_number.includes(searchQuery)
        );
        break;
      case 'transactions':
        data = transactions.filter(transaction =>
          transaction.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          transaction.recipient_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          transaction.id.toLowerCase().includes(searchQuery.toLowerCase())
        );
        break;
      case 'cards':
        data = cards.filter(card =>
          card.last_four.includes(searchQuery) ||
          card.type.toLowerCase().includes(searchQuery.toLowerCase())
        );
        break;
      case 'savings':
        data = savingsGoals.filter(goal =>
          goal.name.toLowerCase().includes(searchQuery.toLowerCase())
        );
        break;
      case 'notifications':
        data = notifications.filter(notification =>
          notification.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          notification.message.toLowerCase().includes(searchQuery.toLowerCase())
        );
        break;
    }

    return data;
  };

  const filteredData = getFilteredData();
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentData = filteredData.slice(startIndex, startIndex + itemsPerPage);

  const formatCurrency = (amount: number, currency: string = 'USD') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const renderTable = () => {
    switch (activeTab) {
      case 'users':
        return (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Balance</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Phone</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {currentData.map((item) => {
                  const user = item as UserProfile;
                  return (
                    <tr key={user.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10">
                            {user.profile_picture ? (
                              <img className="h-10 w-10 rounded-full" src={user.profile_picture} alt="" />
                            ) : (
                              <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                                <UserIcon className="h-6 w-6 text-blue-600" />
                              </div>
                            )}
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {editingId === user.id ? (
                                <div className="flex space-x-2">
                                  <input
                                    type="text"
                                    value={(editForm as UserProfile).first_name || ''}
                                    onChange={(e) => setEditForm({...editForm, first_name: e.target.value})}
                                    className="border rounded px-2 py-1 text-sm"
                                  />
                                  <input
                                    type="text"
                                    value={(editForm as UserProfile).last_name || ''}
                                    onChange={(e) => setEditForm({...editForm, last_name: e.target.value})}
                                    className="border rounded px-2 py-1 text-sm"
                                  />
                                </div>
                              ) : (
                                `${user.first_name} ${user.last_name}`
                              )}
                            </div>
                            <div className="text-sm text-gray-500">
                              {editingId === user.id ? (
                                <input
                                  type="email"
                                  value={(editForm as UserProfile).email || ''}
                                  onChange={(e) => setEditForm({...editForm, email: e.target.value})}
                                  className="border rounded px-2 py-1 text-sm w-full"
                                />
                              ) : (
                                user.email
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{user.account_number}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          onClick={() => handleUserStatusToggle(user.id, user.is_active)}
                          className={`flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                            user.is_active
                              ? 'bg-green-100 text-green-800 hover:bg-green-200'
                              : 'bg-red-100 text-red-800 hover:bg-red-200'
                          }`}
                        >
                          {user.is_active ? (
                            <>
                              <UserCheck className="h-3 w-3 mr-1" />
                              Active
                            </>
                          ) : (
                            <>
                              <UserX className="h-3 w-3 mr-1" />
                              Suspended
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-semibold text-gray-900">
                          {formatCurrency(user.balance, user.currency)}
                        </div>
                        <div className="flex space-x-2 mt-1">
                          <button
                            onClick={() => handleBalanceUpdate(user.id, 100)}
                            className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded hover:bg-green-200"
                          >
                            +100
                          </button>
                          <button
                            onClick={() => handleBalanceUpdate(user.id, -100)}
                            className="text-xs bg-red-100 text-red-800 px-2 py-1 rounded hover:bg-red-200"
                          >
                            -100
                          </button>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {editingId === user.id ? (
                          <input
                            type="text"
                            value={(editForm as UserProfile).phone || ''}
                            onChange={(e) => setEditForm({...editForm, phone: e.target.value})}
                            className="border rounded px-2 py-1 text-sm"
                          />
                        ) : (
                          user.phone || 'Not set'
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(user.created_at)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        {editingId === user.id ? (
                          <div className="flex space-x-2">
                            <button
                              onClick={handleSave}
                              className="text-green-600 hover:text-green-900"
                            >
                              <Save className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="text-gray-600 hover:text-gray-900"
                            >
                              <X className="h-5 w-5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex space-x-2">
                            <button
                              onClick={() => handleEdit(user)}
                              className="text-blue-600 hover:text-blue-900"
                            >
                              <Edit className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => window.open(`/admin/user/${user.id}`, '_blank')}
                              className="text-purple-600 hover:text-purple-900"
                            >
                              <Eye className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => handleDelete(user.id)}
                              className="text-red-600 hover:text-red-900"
                            >
                              <Trash2 className="h-5 w-5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );

      case 'transactions':
        return (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {currentData.map((item) => {
                  const transaction = item as Transaction;
                  return (
                  <tr key={transaction.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-900">
                      {transaction.id.slice(0, 8)}...
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">{transaction.description}</div>
                      {transaction.recipient_name && (
                        <div className="text-sm text-gray-500">To: {transaction.recipient_name}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className={`text-sm font-semibold ${
                        transaction.type === 'credit' ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {transaction.type === 'credit' ? '+' : '-'}
                        {formatCurrency(transaction.amount, transaction.currency)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        transaction.type === 'credit' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {transaction.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <select
                        value={transaction.status}
                        onChange={(e) => handleTransactionStatusUpdate(transaction.id, e.target.value)}
                        className="text-sm border rounded px-2 py-1"
                      >
                        <option value="pending">Pending</option>
                        <option value="completed">Completed</option>
                        <option value="failed">Failed</option>
                      </select>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(transaction.created_at)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => handleDelete(transaction.id)}
                        className="text-red-600 hover:text-red-900"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );

      case 'cards':
        return (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Card Number</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Expires</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {currentData.map((item) => {
                  const card = item as Card;
                  return (
                  <tr key={card.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        card.type === 'Virtual' 
                          ? 'bg-purple-100 text-purple-800' 
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {card.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-mono text-gray-900">
                        **** **** **** {card.last_four}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {card.expires}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <button
                        onClick={() => handleCardStatusToggle(card.id, card.status)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          card.status === 'active'
                            ? 'bg-green-100 text-green-800 hover:bg-green-200'
                            : 'bg-red-100 text-red-800 hover:bg-red-200'
                        }`}
                      >
                        {card.status === 'active' ? 'Active' : 'Frozen'}
                      </button>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(card.created_at)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => handleDelete(card.id)}
                        className="text-red-600 hover:text-red-900"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );

      case 'savings':
        return (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Current Amount</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Target Amount</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Progress</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Interest Rate</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {currentData.map((item) => {
                  const goal = item as SavingsGoal;
                  return (
                  <tr key={goal.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{goal.name}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{formatCurrency(goal.current_amount)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{formatCurrency(goal.target_amount)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-600 h-2 rounded-full" 
                          style={{ width: `${(goal.current_amount / goal.target_amount) * 100}%` }}
                        ></div>
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {((goal.current_amount / goal.target_amount) * 100).toFixed(1)}%
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {goal.interest_rate}%
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => handleDelete(goal.id)}
                        className="text-red-600 hover:text-red-900"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );

      case 'notifications':
        return (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Message</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Read</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {currentData.map((item) => {
                  const notification = item as Notification;
                  return (
                  <tr key={notification.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">{notification.title}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-500 truncate max-w-xs">{notification.message}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-800">
                        {notification.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {notification.read ? (
                        <CheckCircle className="h-5 w-5 text-green-500" />
                      ) : (
                        <XCircle className="h-5 w-5 text-red-500" />
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(notification.created_at)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => handleDelete(notification.id)}
                        className="text-red-600 hover:text-red-900"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      default:
        return null;
    }
  };

  const tabs: TabConfig = [
    { key: 'users', label: 'Users', icon: Users },
    { key: 'transactions', label: 'Transactions', icon: TrendingUp },
    { key: 'cards', label: 'Cards', icon: CreditCard },
    { key: 'savings', label: 'Savings', icon: DollarSign },
    { key: 'notifications', label: 'Notifications', icon: Shield }
  ];

  const handleBulkUserAction = async (action: 'activate' | 'suspend') => {
    if (!confirm(`Are you sure you want to ${action} all users?`)) return;
    
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ 
          is_active: action === 'activate',
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      // Create notifications for all users
      const notificationsToInsert = users.map(user => ({
        user_id: user.id,
        title: `Account ${action === 'activate' ? 'Activated' : 'Suspended'}`,
        message: `Your account has been ${action === 'activate' ? 'activated' : 'suspended'} by the administrator. ${action === 'suspend' ? 'Please contact support for more information.' : ''}`,
        type: 'account',
        read: false
      }));

      await supabase.from('notifications').insert(notificationsToInsert);

      await fetchAllData();
    } catch (error) {
      console.error(`Error ${action}ing all users:`, error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
              <p className="text-sm text-gray-600 mt-1">Manage all bank data and users</p>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={fetchAllData}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </button>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <Search className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Users className="h-8 w-8 text-blue-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Total Users</dt>
                  <dd className="text-lg font-semibold text-gray-900">{stats.totalUsers}</dd>
                  <dd className="text-sm flex items-center space-x-2 mt-1">
                    <span className="text-green-600 flex items-center">
                      <UserCheck className="h-3 w-3 mr-1" />
                      {stats.activeUsers} active
                    </span>
                    <span className="text-red-600 flex items-center">
                      <UserX className="h-3 w-3 mr-1" />
                      {stats.suspendedUsers} suspended
                    </span>
                  </dd>
                </dl>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <DollarSign className="h-8 w-8 text-green-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Total Balance</dt>
                  <dd className="text-lg font-semibold text-gray-900">{formatCurrency(stats.totalBalance)}</dd>
                </dl>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <TrendingUp className="h-8 w-8 text-purple-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Transactions</dt>
                  <dd className="text-lg font-semibold text-gray-900">{stats.totalTransactions}</dd>
                  <dd className="text-sm text-yellow-600">{stats.pendingTransactions} pending</dd>
                </dl>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <CreditCard className="h-8 w-8 text-red-600" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Active Cards</dt>
                  <dd className="text-lg font-semibold text-gray-900">{stats.activeCards}</dd>
                  <dd className="text-sm text-gray-500">{stats.frozenCards} frozen</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        {/* Bulk Actions for Users */}
        {activeTab === 'users' && (
          <div className="mb-6">
            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-medium text-gray-900">User Management</h3>
                  <p className="text-sm text-gray-500">Bulk actions for user accounts</p>
                </div>
                <div className="flex space-x-3">
                  <button
                    onClick={() => handleBulkUserAction('activate')}
                    className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700"
                  >
                    <UserCheck className="h-4 w-4 mr-2" />
                    Activate All
                  </button>
                  <button
                    onClick={() => handleBulkUserAction('suspend')}
                    className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700"
                  >
                    <UserX className="h-4 w-4 mr-2" />
                    Suspend All
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="bg-white rounded-lg shadow">
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const count = 
                  tab.key === 'users' ? users.length :
                  tab.key === 'transactions' ? transactions.length :
                  tab.key === 'cards' ? cards.length :
                  tab.key === 'savings' ? savingsGoals.length :
                  notifications.length;
                
                return (
                  <button
                    key={tab.key}
                    onClick={() => {
                      setActiveTab(tab.key);
                      setCurrentPage(1);
                    }}
                    className={`
                      py-4 px-6 inline-flex items-center border-b-2 font-medium text-sm
                      ${activeTab === tab.key
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                      }
                    `}
                  >
                    <Icon className="h-5 w-5 mr-2" />
                    {tab.label}
                    <span className="ml-2 bg-gray-100 text-gray-900 text-xs font-semibold px-2 py-1 rounded-full">
                      {count}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Table */}
          <div className="p-6">
            {isLoading ? (
              <div className="flex justify-center items-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
              </div>
            ) : filteredData.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-gray-400 mb-4">
                  <AlertCircle className="h-12 w-12 mx-auto" />
                </div>
                <h3 className="text-lg font-medium text-gray-900">No data found</h3>
                <p className="text-gray-500 mt-1">
                  {searchQuery ? 'Try a different search term' : 'No data available'}
                </p>
              </div>
            ) : (
              <>
                {renderTable()}
                
                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3 sm:px-6 mt-6">
                    <div className="flex flex-1 justify-between sm:hidden">
                      <button
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                      >
                        Previous
                      </button>
                      <button
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="relative ml-3 inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                    <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm text-gray-700">
                          Showing <span className="font-medium">{startIndex + 1}</span> to{' '}
                          <span className="font-medium">
                            {Math.min(startIndex + itemsPerPage, filteredData.length)}
                          </span>{' '}
                          of <span className="font-medium">{filteredData.length}</span> results
                        </p>
                      </div>
                      <div>
                        <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm">
                          <button
                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                            className="relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                          >
                            <ChevronLeft className="h-5 w-5" />
                          </button>
                          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                            let pageNum;
                            if (totalPages <= 5) {
                              pageNum = i + 1;
                            } else if (currentPage <= 3) {
                              pageNum = i + 1;
                            } else if (currentPage >= totalPages - 2) {
                              pageNum = totalPages - 4 + i;
                            } else {
                              pageNum = currentPage - 2 + i;
                            }
                            
                            return (
                              <button
                                key={i}
                                onClick={() => setCurrentPage(pageNum)}
                                className={`
                                  relative inline-flex items-center px-4 py-2 text-sm font-semibold
                                  ${currentPage === pageNum
                                    ? 'z-10 bg-blue-600 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600'
                                    : 'text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50'
                                  }
                                `}
                              >
                                {pageNum}
                              </button>
                            );
                          })}
                          <button
                            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                            disabled={currentPage === totalPages}
                            className="relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                          >
                            <ChevronRight className="h-5 w-5" />
                          </button>
                        </nav>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h3>
            <div className="space-y-3">
              <button
                onClick={() => window.open('/admin/create-user', '_blank')}
                className="w-full flex items-center justify-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700"
              >
                <UserIcon className="h-4 w-4 mr-2" />
                Create New User
              </button>
              <button
                onClick={() => window.open('/admin/create-transaction', '_blank')}
                className="w-full flex items-center justify-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
              >
                <TrendingUp className="h-4 w-4 mr-2" />
                Create Transaction
              </button>
              <button
                onClick={() => {
                  const data = filteredData;
                  const csv = convertToCSV(data);
                  downloadCSV(csv, `${activeTab}_${new Date().toISOString().split('T')[0]}.csv`);
                }}
                className="w-full flex items-center justify-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                <Download className="h-4 w-4 mr-2" />
                Export {activeTab}
              </button>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6 md:col-span-2">
            <h3 className="text-lg font-medium text-gray-900 mb-4">System Info</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500">Database</p>
                <p className="text-sm font-medium text-gray-900">Supabase PostgreSQL</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Last Updated</p>
                <p className="text-sm font-medium text-gray-900">
                  {new Date().toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Data</p>
                <p className="text-sm font-medium text-gray-900">
                  {users.length + transactions.length + cards.length + savingsGoals.length + notifications.length} records
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Admin Access</p>
                <p className="text-sm font-medium text-gray-900 flex items-center">
                  <Key className="h-4 w-4 mr-1 text-green-600" />
                  Service Role
                </p>
              </div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4">
              <div className="p-4 bg-green-50 border border-green-200 rounded-md">
                <div className="flex items-center">
                  <UserCheck className="h-5 w-5 text-green-600 mr-2" />
                  <div>
                    <p className="text-sm font-medium text-green-800">Active Users</p>
                    <p className="text-2xl font-bold text-green-900">{stats.activeUsers}</p>
                  </div>
                </div>
              </div>
              <div className="p-4 bg-red-50 border border-red-200 rounded-md">
                <div className="flex items-center">
                  <UserX className="h-5 w-5 text-red-600 mr-2" />
                  <div>
                    <p className="text-sm font-medium text-red-800">Suspended Users</p>
                    <p className="text-2xl font-bold text-red-900">{stats.suspendedUsers}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-md">
              <div className="flex">
                <div className="flex-shrink-0">
                  <Lock className="h-5 w-5 text-yellow-400" />
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-yellow-800">Security Notice</h3>
                  <div className="mt-2 text-sm text-yellow-700">
                    <p>
                      This admin panel uses service role keys. Ensure this page is protected
                      in production environments.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper functions
function convertToCSV(data: any[]) {
  if (data.length === 0) return '';
  
  const headers = Object.keys(data[0]).join(',');
  const rows = data.map(row => 
    Object.values(row).map(value => 
      typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value
    ).join(',')
  );
  
  return [headers, ...rows].join('\n');
}

function downloadCSV(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.URL.revokeObjectURL(url);
}