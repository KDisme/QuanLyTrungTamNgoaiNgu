// Re-export để giữ tương thích ngược với các module require('../services/homework.service')
// Toàn bộ logic nghiệp vụ thực tế nằm trong module tách biệt: ./homework/*
module.exports = require('./homework/index');