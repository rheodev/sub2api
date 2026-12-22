.PHONY: build build-backend build-frontend test test-backend test-frontend test-frontend-critical

FRONTEND_APP ?= frontend2
ifeq ($(filter $(FRONTEND_APP),frontend frontend2),)
$(error FRONTEND_APP must be frontend or frontend2)
endif

FRONTEND_CRITICAL_VITEST := \
	src/i18n/__tests__/localeKeyCompleteness.spec.ts \
	src/api/__tests__/client.spec.ts \
	src/api/__tests__/tokenRefresh.spec.ts \
	src/api/__tests__/keys.bulkUpdate.spec.ts \
	src/composables/__tests__/useModelWhitelist.spec.ts \
	src/components/account/__tests__/OpenAIReferralCell.spec.ts \
	src/components/account/__tests__/OpenAIReferralCell.transport.spec.ts \
	src/components/account/__tests__/OpenAIQuotaResetCell.spark_shadow.spec.ts \
	src/constants/__tests__/platforms.spec.ts \
	src/components/account/__tests__/credentialsBuilder.platformCatalog.spec.ts \
	src/components/account/__tests__/CNProviderQuotaCell.spec.ts \
	src/components/account/__tests__/CreateAccountModal.spec.ts \
	src/components/account/__tests__/EditAccountModal.spec.ts \
	src/components/account/__tests__/credentialsBuilder.spec.ts \
	src/components/account/__tests__/OpenCodeGoProtocolRulesEditor.spec.ts \
	src/components/keys/__tests__/BulkEditKeysModal.spec.ts \
	src/components/admin/user/__tests__/UserPlatformQuotaModal.spec.ts \
	src/views/user/__tests__/KeysView.spec.ts \
	src/api/__tests__/channelMonitorV2.spec.ts \
	src/views/auth/__tests__/LinuxDoCallbackView.spec.ts \
	src/views/auth/__tests__/WechatCallbackView.spec.ts \
	src/views/user/__tests__/PaymentView.spec.ts \
	src/views/user/__tests__/PaymentResultView.spec.ts \
	src/views/user/__tests__/ChannelStatusView.mode.spec.ts \
	src/components/user/profile/__tests__/ProfileInfoCard.spec.ts \
	src/components/user/profile/__tests__/ProfileIdentityBindingsSection.spec.ts \
	src/views/admin/__tests__/SettingsView.spec.ts \
	src/features/channel-monitor-v2/__tests__/designSystem.structure.spec.ts \
	src/features/channel-monitor-v2/__tests__/monitorFormat.spec.ts \
	src/features/channel-monitor-v2/__tests__/monitorZoom.spec.ts \
	src/components/admin/channel/__tests__/PricingEntryCard.modelDefaultPrice.spec.ts

# 一键编译前后端
build: build-backend

build-backend: build-frontend

# 编译后端（复用 backend/Makefile）
build-backend:
	@$(MAKE) -C backend build BUILD_TAGS=embed

# 编译前端（需要已安装依赖）
build-frontend:
	@pnpm --dir $(FRONTEND_APP) run build
ifeq ($(FRONTEND_APP),frontend2)
	@node deploy/stage-frontend.mjs
endif

# 运行测试（后端 + 前端）
test: test-backend test-frontend

test-backend:
	@$(MAKE) -C backend test

test-frontend:
	@pnpm --dir $(FRONTEND_APP) run lint:check
	@pnpm --dir $(FRONTEND_APP) run typecheck
	@$(MAKE) test-frontend-critical

test-frontend-critical:
	@pnpm --dir $(FRONTEND_APP) exec vitest run $(FRONTEND_CRITICAL_VITEST)
ifeq ($(FRONTEND_APP),frontend2)
	@pnpm --dir frontend2 run check:parity
	@pnpm --dir frontend2 exec vitest run src/components/layout/__tests__/workspace.spec.ts src/composables/__tests__/useTableDensity.spec.ts
	@node --test deploy/tests/stage-frontend.test.mjs
endif
