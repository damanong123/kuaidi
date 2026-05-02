const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const TASKS_FILE = path.join(DATA_DIR, 'tasks.json');
const TRANSACTIONS_FILE = path.join(DATA_DIR, 'transactions.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readData(filePath, defaultData) {
  ensureDataDir();
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2));
    return defaultData;
  }
  const content = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(content || '[]');
}

function writeData(filePath, data) {
  ensureDataDir();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

const DB = {
  users: {
    getAll: () => readData(USERS_FILE, []),
    getByUsername: (username) => {
      const users = readData(USERS_FILE, []);
      return users.find(u => u.username === username);
    },
    getById: (id) => {
      const users = readData(USERS_FILE, []);
      return users.find(u => u.id === id);
    },
    create: (user) => {
      const users = readData(USERS_FILE, []);
      users.push(user);
      writeData(USERS_FILE, users);
      return user;
    },
    update: (id, updates) => {
      const users = readData(USERS_FILE, []);
      const index = users.findIndex(u => u.id === id);
      if (index !== -1) {
        users[index] = { ...users[index], ...updates };
        writeData(USERS_FILE, users);
        return users[index];
      }
      return null;
    }
  },
  
  tasks: {
    getAll: () => readData(TASKS_FILE, []),
    getById: (id) => {
      const tasks = readData(TASKS_FILE, []);
      return tasks.find(t => t.id === id);
    },
    getByPublisher: (publisherId) => {
      const tasks = readData(TASKS_FILE, []);
      return tasks.filter(t => t.publisherId === publisherId);
    },
    getByReceiver: (receiverId) => {
      const tasks = readData(TASKS_FILE, []);
      return tasks.filter(t => t.receiverId === receiverId);
    },
    getAvailable: () => {
      const tasks = readData(TASKS_FILE, []);
      return tasks.filter(t => t.status === 'pending');
    },
    create: (task) => {
      const tasks = readData(TASKS_FILE, []);
      tasks.push(task);
      writeData(TASKS_FILE, tasks);
      return task;
    },
    update: (id, updates) => {
      const tasks = readData(TASKS_FILE, []);
      const index = tasks.findIndex(t => t.id === id);
      if (index !== -1) {
        tasks[index] = { ...tasks[index], ...updates };
        writeData(TASKS_FILE, tasks);
        return tasks[index];
      }
      return null;
    }
  },
  
  transactions: {
    getAll: () => readData(TRANSACTIONS_FILE, []),
    getByUserId: (userId) => {
      const transactions = readData(TRANSACTIONS_FILE, []);
      return transactions.filter(t => t.userId === userId);
    },
    create: (transaction) => {
      const transactions = readData(TRANSACTIONS_FILE, []);
      transactions.push(transaction);
      writeData(TRANSACTIONS_FILE, transactions);
      return transaction;
    }
  }
};

module.exports = DB;
