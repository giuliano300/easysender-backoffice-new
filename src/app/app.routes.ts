import { Routes } from '@angular/router';
import { SignInComponent } from './authentication/sign-in/sign-in.component';
import { NotFoundComponent } from './common/not-found/not-found.component';
import { AuthGuard } from './guards/auth.guard';
import { AuthenticationComponent } from './authentication/authentication.component';
import { CrmComponent } from './dashboard/crm/crm.component';
import { UsersComponent } from './pages/users/users.component';
import { ReportComponent } from './pages/sends/report/report.component';
import { TotalReportComponent } from './pages/sends/total-report/total-report.component';
import { SendsComponent } from './pages/sends/sends/sends.component';
import { AddUserComponent } from './pages/users/add-user/add-user.component';
import { ChildrenComponent } from './pages/users/children/children.component';
import { AddChildrenComponent } from './pages/users/add-children/add-children.component';
import { AutomationDashboardComponent } from './dashboard/automation-dashboard/automation-dashboard.component';
import { OperationsComponent } from './pages/operations/operations.component';
import { AccountingComponent } from './pages/accounting/accounting.component';
import { DisasterRecoveryComponent } from './pages/disaster-recovery/disaster-recovery.component';
import { CapUpdatesComponent } from './pages/cap-updates/cap-updates.component';
import { StatusCheckDailyComponent } from './pages/status-check-daily/status-check-daily.component';
import { PosteConsoleComponent } from './pages/poste-console/poste-console.component';
import { PosteErrorsComponent } from './pages/poste-errors/poste-errors.component';
import { Star7UtilityComponent } from './pages/utility/star7-utility.component';
import { ReceiptManagementComponent } from './pages/receipt-management/receipt-management.component';

export const routes: Routes = [
    { path: '', redirectTo : '/dashboard', pathMatch: 'full' },
    {
        path: 'authentication',
        component: AuthenticationComponent,
        children: [
            {path: '', component: SignInComponent}
        ]
    },
    {
        path: 'dashboard', 
        component: CrmComponent,  
        canActivate: [AuthGuard]
    },
    {
        path: 'dashboard/sistemi',
        component: AutomationDashboardComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'sends',
        component: SendsComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'operations',
        component: OperationsComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'accounting',
        component: AccountingComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'disaster-recovery',
        component: DisasterRecoveryComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'aggiornamento-cap',
        component: CapUpdatesComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'rr-inesitate',
        component: ReceiptManagementComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'esiti-giornalieri',
        component: StatusCheckDailyComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'diagnostica-poste',
        component: PosteConsoleComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'errori-poste',
        component: PosteErrorsComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'utility/star7',
        component: Star7UtilityComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'sends/report',
        component: ReportComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'sends/total-report',
        component: TotalReportComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'users',
        component: UsersComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'users/add',
        component: AddUserComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'users/edit/:id',
        component: AddUserComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'users/children/:id',
        component: ChildrenComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'users/children/:id/linkedin',
        component: ChildrenComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'users/add-children/:id',
        component: AddChildrenComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'users/add-children/:id/linkedin',
        component: AddChildrenComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'users/edit-children/:id/:id2',
        component: AddChildrenComponent,
        canActivate: [AuthGuard]
    },
    {
        path: 'users/linked/:id',
        component: ChildrenComponent,
        canActivate: [AuthGuard],
        data: { linkedUser: true }
    },
    {
        path: 'users/add-linked/:id',
        component: AddChildrenComponent,
        canActivate: [AuthGuard],
        data: { linkedUser: true }
    },
    {
        path: 'users/edit-linked/:id/:id2',
        component: AddChildrenComponent,
        canActivate: [AuthGuard],
        data: { linkedUser: true }
    },
    {
        path: '**', 
        component: NotFoundComponent,  
        canActivate: [AuthGuard]} 
];
