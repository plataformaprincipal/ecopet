import { T } from "@/components/shared/i18n/t";
/**
 * Formulário de agendamento — Fase 2 Petshop Web
 * Serviços: Banho e Tosa | Modalidades: Tele-busca ou Entrega no local
 * Calendário: data + horário
 */
import { PetshopDeliveryAddressFields, Required } from "./petshop-address-fields";
import { todayIsoDate } from "@/schemas/validation/dates";

export function SchedulingForm() {
  const minDate = todayIsoDate();

  return (
    <form id="formAgendamento" className="petshop-form" noValidate>
      <div className="row g-3">
        {/* Escolha do serviço: Banho e/ou Tosa */}
        <div className="col-12">
          <fieldset>
            <legend className="form-label fs-6 mb-2">
              <T k="etc.schedulingForm.servicoDesejado" /><Required />
            </legend>
            <p className="text-muted small mb-2"><T k="etc.schedulingForm.selecioneUmOuAmbosOs" /></p>
            <div className="d-flex flex-wrap gap-4">
              <div className="form-check">
                <input
                  className="form-check-input"
                  type="checkbox"
                  name="servico"
                  id="servico-banho"
                  value="banho"
                />
                <label className="form-check-label" htmlFor="servico-banho">
                  <strong>Banho</strong>
                </label>
              </div>
              <div className="form-check">
                <input
                  className="form-check-input"
                  type="checkbox"
                  name="servico"
                  id="servico-tosa"
                  value="tosa"
                />
                <label className="form-check-label" htmlFor="servico-tosa">
                  <strong>Tosa</strong>
                </label>
              </div>
            </div>
            <div id="servicoError" className="invalid-feedback d-block" style={{ display: "none" }}>
              <T k="etc.schedulingForm.selecioneAoMenosUmServico" />
            </div>
          </fieldset>
        </div>

        {/* Modalidade: tele-busca ou entrega no local */}
        <div className="col-12">
          <fieldset>
            <legend className="form-label fs-6 mb-2">
              <T k="etc.schedulingForm.modalidadeDeAgendamento" /><Required />
            </legend>
            <div className="d-flex flex-wrap gap-3">
              <div className="form-check">
                <input
                  className="form-check-input"
                  type="radio"
                  name="tipoServico"
                  id="tipo-tele"
                  value="tele-busca"
                  defaultChecked
                  required
                />
                <label className="form-check-label" htmlFor="tipo-tele">
                  <strong>Tele-busca</strong> <T k="etc.schedulingForm.atendimentoComBuscaDoPet" />
                </label>
              </div>
              <div className="form-check">
                <input
                  className="form-check-input"
                  type="radio"
                  name="tipoServico"
                  id="tipo-entrega"
                  value="entrega"
                  required
                />
                <label className="form-check-label" htmlFor="tipo-entrega">
                  <strong><T k="etc.schedulingForm.entregaNoLocal" /></strong> <T k="etc.schedulingForm.tutorLevaOPetAo" />
                </label>
              </div>
            </div>
          </fieldset>
        </div>

        {/* Calendário: dia e horário */}
        <div className="col-12">
          <h2 className="h6 fw-bold text-success border-bottom pb-2"><T k="etc.schedulingForm.dataEHorario" /></h2>
        </div>
        <div className="col-md-6">
          <label htmlFor="dataAgendamento" className="form-label">
            Data<Required />
          </label>
          <input
            type="date"
            className="form-control"
            id="dataAgendamento"
            name="dataAgendamento"
            min={minDate}
            required
          />
        </div>
        <div className="col-md-6">
          <label htmlFor="horaAgendamento" className="form-label">
            <T k="etc.schedulingForm.horario" /><Required />
          </label>
          <input
            type="time"
            className="form-control"
            id="horaAgendamento"
            name="horaAgendamento"
            min="08:00"
            max="18:00"
            required
          />
          <small className="text-muted"><T k="etc.schedulingForm.funcionamento08hAs18h" /></small>
        </div>

        <div className="col-md-6">
          <label htmlFor="nomeCliente" className="form-label">
            <T k="etc.schedulingForm.nomeDoCliente" /><Required />
          </label>
          <input
            type="text"
            className="form-control"
            id="nomeCliente"
            name="nomeCliente"
            placeholder="Nome completo"
            required
          />
        </div>
        <div className="col-md-6">
          <label htmlFor="telefoneAgendamento" className="form-label">
            Telefone<Required />
          </label>
          <input
            type="tel"
            className="form-control"
            id="telefoneAgendamento"
            name="telefoneAgendamento"
            placeholder="(83) 99901-5377"
            required
          />
        </div>

        <div className="col-md-6">
          <label htmlFor="emailAgendamento" className="form-label">
            <T k="etc.schedulingForm.eMail" /><Required />
          </label>
          <input
            type="email"
            className="form-control"
            id="emailAgendamento"
            name="emailAgendamento"
            placeholder="cliente@email.com"
            required
          />
        </div>
        <div className="col-md-6">
          <label htmlFor="nomePetAgendamento" className="form-label">
            <T k="etc.schedulingForm.nomeDoPet" /><Required />
          </label>
          <input
            type="text"
            className="form-control"
            id="nomePetAgendamento"
            name="nomePetAgendamento"
            placeholder="Nome do pet"
            required
          />
        </div>

        <div className="col-md-6">
          <label htmlFor="numPetsAgendamento" className="form-label">
            <T k="etc.schedulingForm.quantidadeDePets" /><Required />
          </label>
          <input
            type="number"
            className="form-control"
            id="numPetsAgendamento"
            name="numPetsAgendamento"
            min={1}
            max={5}
            defaultValue={1}
            required
          />
        </div>
        <div className="col-md-6">
          <label htmlFor="portePet" className="form-label">
            <T k="etc.schedulingForm.porteDoPet" /><Required />
          </label>
          <select className="form-select" id="portePet" name="portePet" required defaultValue="">
            <option value="" disabled>
              <T k="etc.schedulingForm.selecione" />
            </option>
            <option value="pequeno"><T k="etc.schedulingForm.pequenoAte10Kg" /></option>
            <option value="medio"><T k="etc.schedulingForm.medio1025Kg" /></option>
            <option value="grande">Grande (25+ kg)</option>
          </select>
        </div>

        {/* Endereço exibido apenas para tele-busca */}
        <div className="col-12" id="enderecoEntregaBlock" style={{ display: "none" }}>
          <hr />
          <PetshopDeliveryAddressFields />
        </div>

        <div className="col-12">
          <label htmlFor="obsAgendamento" className="form-label">
            <T k="etc.schedulingForm.observacoes" /><Required />
          </label>
          <textarea
            className="form-control"
            id="obsAgendamento"
            name="obsAgendamento"
            rows={3}
            placeholder="Detalhes do serviço, temperamento do pet, instruções de acesso..."
            required
          />
        </div>

        <div className="col-12">
          <div className="form-check">
            <input
              className="form-check-input"
              type="checkbox"
              id="confirmaAgendamento"
              name="confirmaAgendamento"
              required
            />
            <label className="form-check-label" htmlFor="confirmaAgendamento">
              <T k="etc.schedulingForm.confirmoOsDadosEAutorizo" /><Required />
            </label>
          </div>
        </div>

        <div className="col-12">
          <button type="submit" className="btn btn-primary btn-lg w-100">
            <T k="etc.schedulingForm.confirmarAgendamento" />
          </button>
          <div className="petshop-form-feedback" role="alert" aria-live="polite" />
        </div>
      </div>
    </form>
  );
}
