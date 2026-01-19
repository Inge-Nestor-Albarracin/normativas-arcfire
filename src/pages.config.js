import AdminDashboard from './pages/AdminDashboard';
import Documents from './pages/Documents';
import Home from './pages/Home';
import ManageTrainings from './pages/ManageTrainings';
import ManageUsers from './pages/ManageUsers';
import Requests from './pages/Requests';
import TrainingDetail from './pages/TrainingDetail';
import Evaluation from './pages/Evaluation';
import AdminEvaluations from './pages/AdminEvaluations';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "Documents": Documents,
    "Home": Home,
    "ManageTrainings": ManageTrainings,
    "ManageUsers": ManageUsers,
    "Requests": Requests,
    "TrainingDetail": TrainingDetail,
    "Evaluation": Evaluation,
    "AdminEvaluations": AdminEvaluations,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};