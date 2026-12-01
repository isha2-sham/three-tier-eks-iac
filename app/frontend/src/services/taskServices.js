import axios from "axios";

const apiUrl = process.env.REACT_APP_BACKEND_URL || "/api/tasks";
const aiBaseUrl = process.env.REACT_APP_AI_URL || "/api/ai";

console.log(apiUrl);

export function getTasks() {
  return axios.get(apiUrl);
}

export function addTask(task) {
  return axios.post(apiUrl, task);
}

export function updateTask(id, changes) {
  return axios.put(`${apiUrl}/${id}`, changes);
}

export function deleteTask(id) {
  return axios.delete(`${apiUrl}/${id}`);
}

export function parseTaskText(text) {
  return axios.post(`${aiBaseUrl}/parse`, { text });
}

export function getAiPlan(payload = {}) {
  return axios.post(`${aiBaseUrl}/plan`, payload);
}
