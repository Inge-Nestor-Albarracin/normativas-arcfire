import AdminDashboard from './pages/AdminDashboard';
import Home from './pages/Home';
import ManageTrainings from './pages/ManageTrainings';
import ManageUsers from './pages/ManageUsers';
import TrainingDetail from './pages/TrainingDetail';
import Documents from './pages/Documents';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "Home": Home,
    "ManageTrainings": ManageTrainings,
    "ManageUsers": ManageUsers,
    "TrainingDetail": TrainingDetail,
    "Documents": Documents,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};