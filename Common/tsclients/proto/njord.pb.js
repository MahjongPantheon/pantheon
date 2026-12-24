import { JSONrequest, PBrequest } from "twirpscript";
export { MIN_SUPPORTED_VERSION_0_0_56 } from "twirpscript";
import * as protoAtoms from "./atoms.pb";
export async function UpdatePantheonTournaments(njordTournamentUpdatePayload, config) {
  const response = await PBrequest(
    "/common.Njord/UpdatePantheonTournaments",
    NjordTournamentUpdatePayload.encode(njordTournamentUpdatePayload),
    config
  );
  return protoAtoms.GenericSuccessResponse.decode(response);
}
export async function UpdatePantheonTournamentsJSON(njordTournamentUpdatePayload, config) {
  const response = await JSONrequest(
    "/common.Njord/UpdatePantheonTournaments",
    NjordTournamentUpdatePayloadJSON.encode(njordTournamentUpdatePayload),
    config
  );
  return protoAtoms.GenericSuccessResponseJSON.decode(response);
}
export function createNjord(service) {
  return {
    name: "common.Njord",
    methods: {
      UpdatePantheonTournaments: {
        name: "UpdatePantheonTournaments",
        handler: service.UpdatePantheonTournaments,
        input: {
          protobuf: NjordTournamentUpdatePayload,
          json: NjordTournamentUpdatePayloadJSON
        },
        output: {
          protobuf: protoAtoms.GenericSuccessResponse,
          json: protoAtoms.GenericSuccessResponseJSON
        }
      }
    }
  };
}
export const NjordTournamentUpdatePayload = {
  /**
   * Serializes NjordTournamentUpdatePayload to protobuf.
   */
  encode: function(_msg) {
    return new Uint8Array();
  },
  /**
   * Deserializes NjordTournamentUpdatePayload from protobuf.
   */
  decode: function(_bytes) {
    return {};
  },
  /**
   * Initializes NjordTournamentUpdatePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(_msg, writer) {
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(_msg, _reader) {
    return _msg;
  }
};
export const NjordTournamentUpdatePayloadJSON = {
  /**
   * Serializes NjordTournamentUpdatePayload to JSON.
   */
  encode: function(_msg) {
    return "{}";
  },
  /**
   * Deserializes NjordTournamentUpdatePayload from JSON.
   */
  decode: function(_json) {
    return {};
  },
  /**
   * Initializes NjordTournamentUpdatePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(_msg) {
    return {};
  },
  /**
   * @private
   */
  _readMessage: function(msg, _json) {
    return msg;
  }
};
