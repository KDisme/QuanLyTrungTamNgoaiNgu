import axios from 'axios';

export const DEFAULT_TENANT_SLUG = 'demo';

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  const tenant = localStorage.getItem('tenantSlug') || DEFAULT_TENANT_SLUG;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (tenant && config.url) {
    config.url = config.url.replace(':tenantSlug', tenant);
    // M11 FIX: Dùng regex để match chính xác segment đầu tiên của path
    // Tránh false-positive khi slug là prefix của tên route
    // (ví dụ: slug="ab" khớp sai với "/abc/something" nếu dùng startsWith)
    const escapedSlug = tenant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const hasTenantPrefix = new RegExp(`^/${escapedSlug}(/|$)`).test(config.url);
    if (!hasTenantPrefix && !config.url.startsWith('/portal')) {
      config.url = `/${tenant}${config.url.startsWith('/') ? '' : '/'}${config.url}`;
    }
  }
  return config;
});
const NON_AUTH_ERROR_CODES = ['PASSWORD_REQUIRED', 'INVALID_PASSWORD'];

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const code = err.response?.data?.code;
    if (err.response?.status === 401 && !NON_AUTH_ERROR_CODES.includes(code)) {
      const tenant = localStorage.getItem('tenantSlug') || DEFAULT_TENANT_SLUG;
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('tenantSlug');
      localStorage.removeItem('tenantName');
      window.location.href = `/${tenant}/login`;
    }
    return Promise.reject(err);
  }
);

export default api;

export const authApi = {
  findTenant: (email: string) => api.post('/portal/find-tenant', { email }),
  login: (tenantSlug: string, identifier: string, password: string) =>
  axios.post(`/api/${tenantSlug}/auth/login`, { identifier, password }),
  googleLogin: (tenantSlug: string, idToken: string) =>
    axios.post(`/api/${tenantSlug}/auth/google`, { idToken }),
  me: () => api.get('/auth/me'),
  register: (name: string, slug: string, email: string, password: string, fullName?: string) =>
    api.post('/portal/register', { name, slug, email, password, fullName }),
  sendOtp: (name: string, slug: string, email: string, password: string, fullName?: string) =>
    api.post('/portal/send-otp', { name, slug, email, password, fullName }),
  verifyOtp: (email: string, otpCode: string) =>
    api.post('/portal/verify-otp', { email, otpCode }),
  previewSlug: (name: string) =>
    api.get('/portal/preview-slug', { params: { name } }),
};

export const usersApi = {
  getAll: (params?: object) => api.get('/users', { params }),
  getById: (id: number) => api.get(`/users/${id}`),
  create: (data: object) => api.post('/users', data),
  update: (id: number, data: object) => api.put(`/users/${id}`, data),
  toggleStatus: (id: number) => api.patch(`/users/${id}/toggle-status`),
  resetPassword: (id: number, password?: string) => api.post(`/users/${id}/reset-password`, { password }),
  changePassword: (oldPassword: string, newPassword: string) => api.post('/users/change-password', { oldPassword, newPassword }),
  delete: (id: number) => api.delete(`/users/${id}`),
};

export const branchesApi = {
  getAll: (params?: object) => api.get('/branches', { params }),
  getById: (id: number) => api.get(`/branches/${id}`),
  create: (data: object) => api.post('/branches', data),
  update: (id: number, data: object) => api.put(`/branches/${id}`, data),
  delete: (id: number) => api.delete(`/branches/${id}`),
  addRoom: (branchId: number, data: object) => api.post(`/branches/${branchId}/rooms`, data),
  updateRoom: (branchId: number, roomId: number, data: object) => api.put(`/branches/${branchId}/rooms/${roomId}`, data),
  deleteRoom: (branchId: number, roomId: number) => api.delete(`/branches/${branchId}/rooms/${roomId}`),
};

export const classesApi = {
  getAll: (params?: object) => api.get('/classes', { params }),
  getNextCode: () => api.get('/classes/next-code'),
  getById: (id: number) => api.get(`/classes/${id}`),
  create: (data: object) => api.post('/classes', data),
  update: (id: number, data: object) => api.put(`/classes/${id}`, data),
  delete: (id: number) => api.delete(`/classes/${id}`),
  addStudent: (classId: number, studentId: number) => api.post(`/classes/${classId}/students`, { studentId }),
  removeStudent: (classId: number, studentId: number) => api.delete(`/classes/${classId}/students/${studentId}`),
  getByStudent: (studentId: number) => api.get(`/students/${studentId}/classes`),
};

export const schedulesApi = {
  getList: (params?: object) => api.get('/schedules', { params }),
  getByClass: (classId: number, params?: object) => api.get(`/classes/${classId}/schedules`, { params }),
  getById: (id: number) => api.get(`/schedules/${id}`),
  getUpcoming: (params?: object) => api.get('/schedules/upcoming', { params }),
  preview: (classId: number, data: object) => api.post(`/classes/${classId}/schedules/preview`, data),
  generate: (classId: number, data: object) => api.post(`/classes/${classId}/schedules/generate`, data),
  update: (id: number, data: object) => api.put(`/schedules/${id}`, data),
  cancel: (id: number, note?: string) => api.patch(`/schedules/${id}/cancel`, { note }),
  history: (id: number) => api.get(`/schedules/${id}/history`),
};

export const attendanceApi = {
  getBySchedule: (scheduleId: number) => api.get(`/schedules/${scheduleId}/attendance`),
  save: (scheduleId: number, records: object[]) => api.post(`/schedules/${scheduleId}/attendance`, { records }),
  getStudentAttendance: (studentId: number) => api.get(`/students/${studentId}/attendance`),
};

export const feesApi = {
  // Templates
  getTemplates: () => api.get('/fee-templates'),
  createTemplate: (data: object) => api.post('/fee-templates', data),
  updateTemplate: (id: number, data: object) => api.put(`/fee-templates/${id}`, data),

  // Collections
  getCollections: (params?: object) => api.get('/fee-collections', { params }),
  getCollectionById: (id: number) => api.get(`/fee-collections/${id}`),
  createCollection: (data: object) => api.post('/fee-collections', data),
  activateCollection: (id: number) => api.patch(`/fee-collections/${id}/activate`),
  closeCollection: (id: number) => api.patch(`/fee-collections/${id}/close`),
  cancelCollection: (id: number) => api.patch(`/fee-collections/${id}/cancel`),

  // Payments
  recordPayment: (itemId: number, data: object) => api.post(`/fee-items/${itemId}/pay`, data),
  getItemHistory: (itemId: number) => api.get(`/fee-items/${itemId}/history`),
  cancelTransaction: (id: number) => api.patch(`/fee-transactions/${id}/cancel`),

  // Student
  getStudentCollections: (studentId: number) => api.get(`/students/${studentId}/fee-collections`),

  // Expenses
  getExpenses: (params?: object) => api.get('/expenses', { params }),
  createExpense: (data: object) => api.post('/expenses', data),
  updateExpense: (id: number, data: object) => api.put(`/expenses/${id}`, data),
  deleteExpense: (id: number) => api.delete(`/expenses/${id}`),
};

export const payosApi = {
  createPaymentLink: (feeItemId: number) =>
    api.post('/payments/create-link', { feeItemId }),
  getOrderStatus: (orderCode: number) =>
    api.get(`/payments/status/${orderCode}`),
  getMyOrders: (feeItemId?: number) =>
    api.get('/payments/my-orders', { params: feeItemId ? { feeItemId } : undefined }),
};

export const dashboardApi = {
  getStats: (params?: object) => api.get('/dashboard', { params }),
};

// Exam module
export const examFormatsApi = {
  getAll: () => api.get('/exam-formats'),
};

export const examMediaApi = {
  upload: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post('/exam-media', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
};

export const examQuestionGroupsApi = {
  getAll: (params?: object) => api.get('/exam-question-groups', { params }),
};

export const examQuestionsApi = {
  importVstep: (file: File, commit: boolean) => {
    const body = new FormData();
    body.append('file', file);
    return api.post('/exam-import/vstep', body, { params: { commit: commit ? 1 : 0 }, timeout: 180000 });
  },
  getAll: (params?: object) => api.get('/exam-questions', { params }),
  getById: (id: number) => api.get(`/exam-questions/${id}`),
  create: (data: object) => api.post('/exam-questions', data),
  update: (id: number, data: object) => api.put(`/exam-questions/${id}`, data),
  delete: (id: number) => api.delete(`/exam-questions/${id}`),
};

export const examSetsApi = {
  getAll: (params?: object) => api.get('/exam-sets', { params }),
  getById: (id: number) => api.get(`/exam-sets/${id}`),
  create: (data: object) => api.post('/exam-sets', data),
  update: (id: number, data: object) => api.put(`/exam-sets/${id}`, data),
  generate: (data: object) => api.post('/exam-sets/generate', data),
  delete: (id: number) => api.delete(`/exam-sets/${id}`),
};

export const mockExamsApi = {
  getAll: (params?: object) => api.get('/mock-exams', { params }),
  getById: (id: number) => api.get(`/mock-exams/${id}`),
  create: (data: object) => api.post('/mock-exams', data),
  update: (id: number, data: object) => api.put(`/mock-exams/${id}`, data),
  delete: (id: number) => api.delete(`/mock-exams/${id}`),
  start: (mockExamStudentId: number, options?: { attemptId?: number; nextSkill?: string }) => api.post(`/mock-exam-students/${mockExamStudentId}/start`, options),
  resetInProgress: (mockExamStudentId: number) => api.post(`/mock-exam-students/${mockExamStudentId}/reset-in-progress`),
  saveAnswer: (mockExamStudentId: number, answer: object) => api.post(`/mock-exam-students/${mockExamStudentId}/save-answer`, { answer }),
  saveAnswers: (mockExamStudentId: number, answers: object[]) => api.post(`/mock-exam-students/${mockExamStudentId}/save-answers`, { answers }),
  uploadRecording: (mockExamStudentId: number, file: Blob | File) => {
    const form = new FormData();
    const name = file instanceof File ? file.name : `speaking-${Date.now()}.webm`;
    form.append('file', file, name);
    return api.post(`/mock-exam-students/${mockExamStudentId}/recording`, form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 });
  },
  submit: (mockExamStudentId: number, answers: object[]) => api.post(`/mock-exam-students/${mockExamStudentId}/submit`, { answers }),
  grade: (mockExamStudentId: number, data: object) => api.patch(`/mock-exam-students/${mockExamStudentId}/grade`, data),
  runAiGrading: (mockExamStudentId: number, reviewRunId?: string) => api.post(`/mock-exam-students/${mockExamStudentId}/ai-grade`, { reviewRunId }, { timeout: 180000 }),
  getGradingHistory: (mockExamStudentId: number) => api.get(`/mock-exam-students/${mockExamStudentId}/grading-history`),
  publishGrade: (mockExamStudentId: number) => api.post(`/mock-exam-students/${mockExamStudentId}/publish-grade`),
  getAiConfig: () => api.get('/exam-ai-config'),
  getAiQuota: () => api.get('/exam-ai-quota'),
};

export const homeworkApi = {
  getAll: (params?: object) => api.get('/homework-assignments', { params }),
  getById: (id: number, password?: string) => api.get(`/homework-assignments/${id}`, { params: password ? { password } : undefined }),
  create: (data: object) => api.post('/homework-assignments', data),
  update: (id: number, data: object) => api.put(`/homework-assignments/${id}`, data),
  delete: (id: number) => api.delete(`/homework-assignments/${id}`),
  submit: (id: number, data: object) => api.post(`/homework-assignments/${id}/submit`, data),
  grade: (submissionId: number, data: object) => api.patch(`/homework-submissions/${submissionId}/grade`, data),
  getPreview: (id: number) => api.get(`/homework-assignments/${id}/preview`),
};

export const homeworkQuestionBankApi = {
  getAll: (params?: object) => api.get('/homework-question-bank', { params }),
  create: (data: object) => api.post('/homework-question-bank', data),
  update: (id: number, data: object) => api.put(`/homework-question-bank/${id}`, data),
  delete: (id: number) => api.delete(`/homework-question-bank/${id}`),
  bulkCreate: (data: object) => api.post('/homework-question-bank/bulk', data),
  getUsage: (id: number) => api.get(`/homework-question-bank/${id}/usage`),
};

export const homeworkAdaptiveApi = {
  start: (assignmentId: number) => api.post(`/homework-assignments/${assignmentId}/adaptive/start`),
  answer: (sessionId: number, data: { questionId: number; studentAnswer: string }) =>
    api.post(`/homework-adaptive-sessions/${sessionId}/answer`, data),
};

export const notificationsApi = {
  getAll: (params?: object) => api.get('/notifications', { params }),
  unreadCount: () => api.get('/notifications/unread-count'),
  markRead: (id: number) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
};

export const activityLogApi = {
  getAll: (params?: object) => api.get('/activity-logs', { params }),
  getActors: () => api.get('/activity-logs/actors'),
};

export const aiGradingTrialApi = {
  import: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post('/ai-grading-trials/import', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 });
  },
  list: () => api.get('/ai-grading-trials'),
  getOne: (batchId: number) => api.get(`/ai-grading-trials/${batchId}`),
  run: (batchId: number) => api.post(`/ai-grading-trials/${batchId}/run`, {}, { timeout: 600000 }), // chấm nhiều bài, chờ lâu hơn bình thường
  compare: (batchId: number, threshold = 0.5) => api.get(`/ai-grading-trials/${batchId}/compare`, { params: { threshold } }),
  setTeacherScore: (rowId: number, teacherScore: number | null) => api.patch(`/ai-grading-trial-rows/${rowId}/teacher-score`, { teacherScore }),
};

// So sánh phương án chấm: từng bài / gộp N bài / gộp ZIP (đo token, thời gian, điểm từng bài)
export type AiExperimentRequest =
  | { method: 'pack'; packSize: number | 'all' }
  | { method: 'zip'; codeExecution?: boolean };

export const aiGradingExperimentApi = {
  start: (batchId: number, body: AiExperimentRequest) => api.post(`/ai-grading-trials/${batchId}/experiments`, body),
  report: (batchId: number, threshold = 0.5) => api.get(`/ai-grading-trials/${batchId}/experiments/report`, { params: { threshold } }),
  stop: (experimentId: number) => api.post(`/ai-grading-experiments/${experimentId}/stop`, {}),
  remove: (experimentId: number) => api.delete(`/ai-grading-experiments/${experimentId}`),
};
