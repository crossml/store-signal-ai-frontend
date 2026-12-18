import { configureStore } from "@reduxjs/toolkit";
import AuthSlice from "@/redux/api-slice/auth-slice";
import OnboardingSlice from "@/redux/api-slice/onboarding-slice";
import StoresSlice from "@/redux/api-slice/stores-slice";
import DashboardSlice from "@/redux/api-slice/dashboard-slice";
import ThreadSlice from "@/redux/api-slice/thread-slice";
import KnowledgeRagSlice from "@/redux/api-slice/knowledge-rag-slice";
import KnowledgeTestAiSlice from "@/redux/api-slice/knowledge-test-ai-slice";
import CustomizationSlice from "@/redux/api-slice/customization-slice";
import TenancySlice from "@/redux/api-slice/tenancy-slice";
import BrandVoiceSlice from "@/redux/api-slice/brand-voice-slice";
import IntegrationSlice from "@/redux/api-slice/integrations-slice";
import SupportTicketsSlice from "@/redux/api-slice/support-ticket-slice";
import SocialAISlice from "@/redux/api-slice/social-ai-slice";
import AIUsageSlice from "@/redux/api-slice/ai-usage-slice";
import BillingSlice from "@/redux/api-slice/billing-slice";
import StoreSettingsSlice from "@/redux/api-slice/store-settings-slice";
import CustomerSlice from "@/redux/api-slice/customer-slice";
import OrderSlice from "@/redux/api-slice/order-slice";
import GuestSlice from "@/redux/api-slice/guest-slice";
import CampaignSlice from "@/redux/api-slice/campaign-slice";
import NotificationSlice from "@/redux/api-slice/notification-slice";
import SlaPolicySlice from "@/redux/api-slice/sla-policy-slice";
import EmailChannelSlice from "@/redux/api-slice/email-channel-slice";
import DashboardChecklistSlice from "@/redux/api-slice/dashboard-checklist-slice";
import PortalTourSlice from "@/redux/api-slice/portal-tour-slice";

const store = configureStore({
  reducer: {
    GetAuthReducer: AuthSlice,
    GetOnboardingReducer: OnboardingSlice,
    GetStoresReducer: StoresSlice,
    GetStoreSettingsReducer: StoreSettingsSlice,
    GetCustomerReducer: CustomerSlice,
    GetOrderReducer: OrderSlice,
    GetGuestReducer: GuestSlice,
    GetDashboardReducer: DashboardSlice,
    GetThreadReducer: ThreadSlice,
    GetKnowledgeRagReducer: KnowledgeRagSlice,
    GetKnowledgeTestAiReducer: KnowledgeTestAiSlice,
    GetCustomizationReducer: CustomizationSlice,
    GetTenancyReducer: TenancySlice,
    GetBrandVoiceReducer: BrandVoiceSlice,
    GetIntegrationReducer: IntegrationSlice,
    GetSupportTicketsReducer: SupportTicketsSlice,
    GetSocialAIReducer: SocialAISlice,
    GetAIUsageReducer: AIUsageSlice,
    GetBillingReducer: BillingSlice,
    GetCampaignReducer: CampaignSlice,
    GetNotificationReducer: NotificationSlice,
    GetSlaPolicyReducer: SlaPolicySlice,
    GetEmailChannelReducer: EmailChannelSlice,
    GetDashboardChecklistReducer: DashboardChecklistSlice,
    GetPortalTourReducer: PortalTourSlice,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export default store;
