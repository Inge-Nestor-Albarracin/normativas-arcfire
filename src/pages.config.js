import AdminDashboard from './pages/AdminDashboard';
import AdminEvaluations from './pages/AdminEvaluations';
import Documents from './pages/Documents';
import Evaluation from './pages/Evaluation';
import Home from './pages/Home';
import ManageTrainings from './pages/ManageTrainings';
import ManageUsers from './pages/ManageUsers';
import Requests from './pages/Requests';
import TrainingDetail from './pages/TrainingDetail';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "AdminEvaluations": AdminEvaluations,
    "Documents": Documents,
    "Evaluation": Evaluation,
    "Home": Home,
    "ManageTrainings": ManageTrainings,
    "ManageUsers": ManageUsers,
    "Requests": Requests,
    "TrainingDetail": TrainingDetail,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};