// SPDX-License-Identifier: MIT
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import LoginView from './LoginView.vue';

describe('REQ-002: LoginView accesible', () => {
  it('emite submit con credenciales saneadas y renderiza alertas/loading', async () => {
    const wrapper = mount(LoginView, {
      props: { loading: false, errorMessage: 'Credenciales inválidas' },
    });

    expect(wrapper.get('[role="alert"]').text()).toContain('Credenciales inválidas');
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('submit')).toBeUndefined();

    await wrapper.get('#ecoflow-username').setValue('  viewer  ');
    await wrapper.get('#ecoflow-password').setValue('ViewerPass123!');
    await wrapper.get('form').trigger('submit');

    expect(wrapper.emitted('submit')).toEqual([['viewer', 'ViewerPass123!']]);
    await wrapper.setProps({ loading: true, errorMessage: null });
    expect(wrapper.get('button[type="submit"]').text()).toContain('Verificando');
    wrapper.unmount();
  });
});
