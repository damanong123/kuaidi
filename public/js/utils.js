const API_BASE = '/api';

function getCurrentUser() {
  const userStr = localStorage.getItem('currentUser');
  return userStr ? JSON.parse(userStr) : null;
}

function setCurrentUser(user) {
  localStorage.setItem('currentUser', JSON.stringify(user));
}

function clearCurrentUser() {
  localStorage.removeItem('currentUser');
}

function checkAuth() {
  const user = getCurrentUser();
  if (!user) {
    window.location.href = 'index.html';
    return false;
  }
  return true;
}

function updateWalletDisplay() {
  const user = getCurrentUser();
  if (!user) return;
  
  fetch(`${API_BASE}/wallet/balance?userId=${user.id}`)
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        const walletBadges = document.querySelectorAll('.wallet-badge');
        walletBadges.forEach(badge => {
          badge.textContent = `¥${data.balance.toFixed(2)}`;
        });
        const currentUser = getCurrentUser();
        if (currentUser) {
          currentUser.wallet = data.balance;
          setCurrentUser(currentUser);
        }
      }
    })
    .catch(err => console.error('获取钱包余额失败:', err));
}

function showToast(message, type = 'success') {
  const existingToast = document.querySelector('.toast');
  if (existingToast) {
    existingToast.remove();
  }
  
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  
  setTimeout(() => {
    toast.remove();
  }, 3000);
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function getTaskStatusText(status) {
  const statusMap = {
    'pending': '待接取',
    'accepted': '进行中',
    'completed': '已完成'
  };
  return statusMap[status] || status;
}

function getTaskTypeText(type) {
  return type === 'express' ? '快递代取' : '外卖代取';
}
