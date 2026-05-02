const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const DB = require('./database');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const uploadDir = path.join(__dirname, 'uploads');
const fs = require('fs');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});
const upload = multer({ storage });

app.post('/api/register', (req, res) => {
  const { username, password, phone } = req.body;
  
  if (!username || !password || !phone) {
    return res.json({ success: false, message: '请填写完整信息' });
  }
  
  if (DB.users.getByUsername(username)) {
    return res.json({ success: false, message: '用户名已存在' });
  }
  
  const user = {
    id: uuidv4(),
    username,
    password,
    phone,
    wallet: 0,
    createdAt: new Date().toISOString()
  };
  
  DB.users.create(user);
  
  res.json({ 
    success: true, 
    message: '注册成功',
    user: { id: user.id, username: user.username, phone: user.phone, wallet: user.wallet }
  });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  
  const user = DB.users.getByUsername(username);
  
  if (!user) {
    return res.json({ success: false, message: '用户不存在' });
  }
  
  if (user.password !== password) {
    return res.json({ success: false, message: '密码错误' });
  }
  
  res.json({ 
    success: true, 
    message: '登录成功',
    user: { id: user.id, username: user.username, phone: user.phone, wallet: user.wallet }
  });
});

app.post('/api/user/info', (req, res) => {
  const { userId } = req.body;
  
  const user = DB.users.getById(userId);
  
  if (!user) {
    return res.json({ success: false, message: '用户不存在' });
  }
  
  res.json({ 
    success: true,
    user: { id: user.id, username: user.username, phone: user.phone, wallet: user.wallet }
  });
});

app.post('/api/tasks/publish', upload.single('foodImage'), (req, res) => {
  const { publisherId, taskType, reward } = req.body;
  
  if (!publisherId || !taskType || !reward) {
    return res.json({ success: false, message: '缺少必要参数' });
  }
  
  const user = DB.users.getById(publisherId);
  if (!user) {
    return res.json({ success: false, message: '用户不存在' });
  }
  
  const rewardNum = parseFloat(reward);
  if (isNaN(rewardNum) || rewardNum <= 0) {
    return res.json({ success: false, message: '金额无效' });
  }
  
  if (user.wallet < rewardNum) {
    return res.json({ success: false, message: '钱包余额不足，请先充值' });
  }
  
  let taskData = {
    id: uuidv4(),
    publisherId,
    taskType,
    reward: rewardNum,
    status: 'pending',
    createdAt: new Date().toISOString()
  };
  
  if (taskType === 'express') {
    const { stationLocation, trackingNumber, name, phone } = req.body;
    if (!stationLocation || !trackingNumber || !name || !phone) {
      return res.json({ success: false, message: '请填写完整的快递信息' });
    }
    taskData = {
      ...taskData,
      stationLocation,
      trackingNumber,
      name,
      phone
    };
  } else if (taskType === 'food') {
    const { foodPhone, merchant } = req.body;
    if (!foodPhone || !merchant) {
      return res.json({ success: false, message: '请填写完整的外卖信息' });
    }
    taskData = {
      ...taskData,
      foodPhone,
      merchant,
      foodImage: req.file ? `/uploads/${req.file.filename}` : null
    };
  } else {
    return res.json({ success: false, message: '无效的任务类型' });
  }
  
  DB.users.update(publisherId, { wallet: user.wallet - rewardNum });
  
  DB.transactions.create({
    id: uuidv4(),
    userId: publisherId,
    type: 'freeze',
    amount: rewardNum,
    description: `发布${taskType === 'express' ? '快递' : '外卖'}任务冻结金额`,
    createdAt: new Date().toISOString()
  });
  
  DB.tasks.create(taskData);
  
  res.json({ 
    success: true, 
    message: '任务发布成功',
    task: taskData
  });
});

app.get('/api/tasks/available', (req, res) => {
  const tasks = DB.tasks.getAvailable();
  res.json({ success: true, tasks });
});

app.get('/api/tasks/my-published', (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    return res.json({ success: false, message: '缺少用户ID' });
  }
  const tasks = DB.tasks.getByPublisher(userId);
  res.json({ success: true, tasks });
});

app.get('/api/tasks/my-received', (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    return res.json({ success: false, message: '缺少用户ID' });
  }
  const tasks = DB.tasks.getByReceiver(userId);
  res.json({ success: true, tasks });
});

app.post('/api/tasks/accept', (req, res) => {
  const { taskId, receiverId } = req.body;
  
  if (!taskId || !receiverId) {
    return res.json({ success: false, message: '缺少必要参数' });
  }
  
  const task = DB.tasks.getById(taskId);
  if (!task) {
    return res.json({ success: false, message: '任务不存在' });
  }
  
  if (task.status !== 'pending') {
    return res.json({ success: false, message: '任务已被接取或已完成' });
  }
  
  if (task.publisherId === receiverId) {
    return res.json({ success: false, message: '不能接取自己发布的任务' });
  }
  
  const updatedTask = DB.tasks.update(taskId, {
    receiverId,
    status: 'accepted',
    acceptedAt: new Date().toISOString()
  });
  
  res.json({ 
    success: true, 
    message: '任务接取成功',
    task: updatedTask
  });
});

app.post('/api/tasks/complete', (req, res) => {
  const { taskId, completerId } = req.body;
  
  if (!taskId || !completerId) {
    return res.json({ success: false, message: '缺少必要参数' });
  }
  
  const task = DB.tasks.getById(taskId);
  if (!task) {
    return res.json({ success: false, message: '任务不存在' });
  }
  
  if (task.status !== 'accepted') {
    return res.json({ success: false, message: '任务状态不正确' });
  }
  
  if (task.receiverId !== completerId) {
    return res.json({ success: false, message: '只能完成自己接取的任务' });
  }
  
  const receiver = DB.users.getById(completerId);
  if (!receiver) {
    return res.json({ success: false, message: '接取者不存在' });
  }
  
  DB.tasks.update(taskId, {
    status: 'completed',
    completedAt: new Date().toISOString()
  });
  
  DB.users.update(completerId, { wallet: receiver.wallet + task.reward });
  
  DB.transactions.create({
    id: uuidv4(),
    userId: completerId,
    type: 'income',
    amount: task.reward,
    description: `完成${task.taskType === 'express' ? '快递' : '外卖'}任务获得酬劳`,
    createdAt: new Date().toISOString()
  });
  
  res.json({ 
    success: true, 
    message: '任务完成，酬劳已到账'
  });
});

app.get('/api/wallet/balance', (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    return res.json({ success: false, message: '缺少用户ID' });
  }
  
  const user = DB.users.getById(userId);
  if (!user) {
    return res.json({ success: false, message: '用户不存在' });
  }
  
  res.json({ success: true, balance: user.wallet });
});

app.post('/api/wallet/recharge', (req, res) => {
  const { userId, amount } = req.body;
  
  if (!userId || !amount) {
    return res.json({ success: false, message: '缺少必要参数' });
  }
  
  const amountNum = parseFloat(amount);
  if (isNaN(amountNum) || amountNum <= 0) {
    return res.json({ success: false, message: '充值金额无效' });
  }
  
  const user = DB.users.getById(userId);
  if (!user) {
    return res.json({ success: false, message: '用户不存在' });
  }
  
  DB.users.update(userId, { wallet: user.wallet + amountNum });
  
  DB.transactions.create({
    id: uuidv4(),
    userId,
    type: 'recharge',
    amount: amountNum,
    description: '钱包充值',
    createdAt: new Date().toISOString()
  });
  
  res.json({ 
    success: true, 
    message: '充值成功',
    newBalance: user.wallet + amountNum
  });
});

app.get('/api/transactions', (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    return res.json({ success: false, message: '缺少用户ID' });
  }
  
  const transactions = DB.transactions.getByUserId(userId);
  res.json({ success: true, transactions });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});
