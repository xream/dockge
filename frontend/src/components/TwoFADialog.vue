<template>
    <div ref="modal" class="modal fade" tabindex="-1" data-bs-backdrop="static">
        <div class="modal-dialog">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">
                        {{ $t("Setup 2FA") }}
                        <span v-if="twoFAStatus == true" class="badge bg-primary">{{ $t("Active") }}</span>
                        <span v-if="twoFAStatus == false" class="badge bg-primary">{{ $t("Inactive") }}</span>
                    </h5>
                    <button :disabled="processing" type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close" />
                </div>
                <div class="modal-body">
                    <div class="mb-3">
                        <div v-if="uri && twoFAStatus == false" class="mx-auto text-center" style="width: 210px;">
                            <vue-qrcode :key="uri" :value="uri" type="image/png" :quality="1" :color="{ light: '#ffffffff' }" />
                            <button v-show="!showSecret" type="button" class="btn btn-outline-primary btn-sm mt-2" @click="showSecret = true">{{ $t("Show Secret") }}</button>
                        </div>
                        <p v-if="showSecret && twoFAStatus == false" class="text-break mt-2">{{ secret }}</p>

                        <div v-if="!(uri && twoFAStatus == false)" class="mb-3">
                            <label for="current-password" class="form-label">
                                {{ $t("Current Password") }}
                            </label>
                            <input
                                id="current-password"
                                v-model="currentPassword"
                                type="password"
                                class="form-control"
                                autocomplete="current-password"
                                required
                            />
                        </div>

                        <button v-if="uri == null && twoFAStatus == false" class="btn btn-primary" type="button" @click="prepare2FA()">
                            {{ $t("Enable 2FA") }}
                        </button>

                        <div v-if="uri || twoFAStatus == true" class="mt-3">
                            <label for="twofa-token" class="form-label">{{ $t("Verification Code") }}</label>
                            <input id="twofa-token" v-model="token" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" class="form-control" autocomplete="one-time-code" required>
                        </div>

                        <button v-if="twoFAStatus == true" class="btn btn-danger mt-3" type="button" :disabled="processing || token.length !== 6" @click="confirmDisableTwoFA()">
                            {{ $t("Disable 2FA") }}
                        </button>
                    </div>
                </div>

                <div v-if="uri && twoFAStatus == false" class="modal-footer">
                    <button type="button" class="btn btn-primary" :disabled="processing || token.length !== 6" @click="confirmEnableTwoFA()">
                        <div v-if="processing" class="spinner-border spinner-border-sm me-1"></div>
                        {{ $t("Save") }}
                    </button>
                </div>
            </div>
        </div>
    </div>

    <Confirm ref="confirmEnableTwoFA" btn-style="btn-danger" :yes-text="$t('Yes')" :no-text="$t('No')" @yes="save2FA">
        {{ $t("confirmEnableTwoFAMsg") }}
    </Confirm>

    <Confirm ref="confirmDisableTwoFA" btn-style="btn-danger" :yes-text="$t('Yes')" :no-text="$t('No')" @yes="disable2FA">
        {{ $t("confirmDisableTwoFAMsg") }}
    </Confirm>
</template>

<script lang="ts">
import { Modal } from "bootstrap";
import Confirm from "./Confirm.vue";
import VueQrcode from "vue-qrcode";
import { useToast } from "vue-toastification";
const toast = useToast();

export default {
    components: {
        Confirm,
        VueQrcode,
    },
    data() {
        return {
            currentPassword: "",
            processing: false,
            uri: null,
            secret: "",
            twoFAStatus: null,
            token: "",
            showSecret: false,
        };
    },
    mounted() {
        this.modal = new Modal(this.$refs.modal);
        this.$refs.modal.addEventListener("hidden.bs.modal", this.reset);
    },
    unmounted() {
        this.$refs.modal.removeEventListener("hidden.bs.modal", this.reset);
    },
    methods: {
        /** Show the dialog */
        show() {
            this.reset();
            this.getStatus();
            this.modal.show();
        },

        reset() {
            this.currentPassword = "";
            this.processing = false;
            this.uri = null;
            this.secret = "";
            this.twoFAStatus = null;
            this.token = "";
            this.showSecret = false;
        },

        /** Show dialog to confirm enabling 2FA */
        confirmEnableTwoFA() {
            this.$refs.confirmEnableTwoFA.show();
        },

        /** Show dialog to confirm disabling 2FA */
        confirmDisableTwoFA() {
            this.$refs.confirmDisableTwoFA.show();
        },

        /** Prepare 2FA configuration */
        prepare2FA() {
            this.processing = true;

            this.$root.getSocket().emit("prepare2FA", this.currentPassword, (res) => {
                this.processing = false;

                if (res.ok) {
                    this.uri = res.uri;
                    this.secret = res.secret;
                } else {
                    toast.error(res.msg);
                }
            });
        },

        /** Save the current 2FA configuration */
        save2FA() {
            this.processing = true;

            this.$root.getSocket().emit("save2FA", this.currentPassword, this.token, this.secret, (res) => {
                this.processing = false;

                if (res.ok) {
                    this.$root.toastRes(res);
                    this.modal.hide();
                } else {
                    toast.error(res.msg);
                }
            });
        },

        /** Disable 2FA for this user */
        disable2FA() {
            this.processing = true;

            this.$root.getSocket().emit("disable2FA", this.currentPassword, this.token, (res) => {
                this.processing = false;

                if (res.ok) {
                    this.$root.toastRes(res);
                    this.modal.hide();
                } else {
                    toast.error(res.msg);
                }
            });
        },

        /** Get current status of 2FA */
        getStatus() {
            this.$root.getSocket().emit("twoFAStatus", (res) => {
                if (res.ok) {
                    this.twoFAStatus = res.status;
                } else {
                    toast.error(res.msg);
                }
            });
        },
    },
};
</script>

<style lang="scss" scoped>
@import "../styles/vars.scss";

.dark {
    .modal-dialog .form-text, .modal-dialog p {
        color: $dark-font-color;
    }
}
</style>
