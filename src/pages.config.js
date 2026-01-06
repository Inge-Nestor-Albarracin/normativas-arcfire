import AdminDashboard from './pages/AdminDashboard';
import Documents from './pages/Documents';
import Home from './pages/Home';
import ManageTrainings from './pages/ManageTrainings';
import ManageUsers from './pages/ManageUsers';
import TrainingDetail from './pages/TrainingDetail';
import Requests from './pages/Requests';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "Documents": Documents,
    "Home": Home,
    "ManageTrainings": ManageTrainings,
    "ManageUsers": ManageUsers,
    "TrainingDetail": TrainingDetail,
    "Requests": Requests,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};