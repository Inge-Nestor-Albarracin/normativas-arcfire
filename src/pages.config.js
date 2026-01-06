import Home from './pages/Home';
import TrainingDetail from './pages/TrainingDetail';
import AdminDashboard from './pages/AdminDashboard';
import ManageTrainings from './pages/ManageTrainings';
import ManageUsers from './pages/ManageUsers';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Home": Home,
    "TrainingDetail": TrainingDetail,
    "AdminDashboard": AdminDashboard,
    "ManageTrainings": ManageTrainings,
    "ManageUsers": ManageUsers,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};